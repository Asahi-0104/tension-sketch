// Checks the UI-thread functions ("worklets") the way the iPhone runs them.
//
// On the phone, a function marked 'worklet' (and every callback of a gesture or of
// useAnimatedStyle, useAnimatedProps, useAnimatedReaction, useDerivedValue) runs in
// a second JavaScript runtime. The build turns it into a piece of text like
//
//     (function releaseProgress(progress, snap) {
//       const [SNAP, clampProgress] = this.__closure;   // the values it captured
//       ...
//     })
//
// and that text is all the second runtime gets. A browser and Jest run the original
// function instead, with the whole file in scope, so they cannot notice when the
// text version uses something it cannot see. On the phone that ends the app.
//
// This script compiles the project's files with Expo's own Babel preset for iOS,
// takes every worklet's text, and reports three kinds of mistakes:
//   1. a default value of a parameter that uses a captured name. Default values are
//      worked out before the first line of the function, so the captured values do
//      not exist yet. (This crashed the Lift handle: `snap = SNAP`.)
//   2. a name that is neither captured, nor declared in the worklet, nor built in;
//   3. a call to a captured function that is not a worklet itself.
//
//   node tools/check_worklets.mjs            check app/ and src/
//   node tools/check_worklets.mjs --list     also list every worklet and what it captures
//
// `npm run verify` runs it.

import { transformSync } from '@babel/core';
import { parse } from '@babel/parser';
import traverseModule from '@babel/traverse';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const traverse = traverseModule.default ?? traverseModule;
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// Expo's Babel preset is installed as a part of the `expo` package.
const expoPreset = createRequire(join(root, 'node_modules', 'expo', 'package.json')).resolve('babel-preset-expo');
const list = process.argv.includes('--list');

/** Names every JavaScript runtime has. */
const BUILT_IN = new Set([
  'Math', 'Number', 'String', 'Boolean', 'Array', 'Object', 'JSON', 'Date', 'Error', 'TypeError', 'RangeError',
  'Symbol', 'Map', 'Set', 'WeakMap', 'WeakSet', 'Promise', 'RegExp', 'parseFloat', 'parseInt', 'isNaN', 'isFinite',
  'Infinity', 'NaN', 'undefined', 'console', 'globalThis', 'global', 'performance', 'requestAnimationFrame',
  'cancelAnimationFrame', 'setTimeout', 'clearTimeout', 'queueMicrotask', 'arguments',
]);

/** Functions of the animation libraries that may be called inside a worklet. */
const LIBRARY_WORKLETS = new Set([
  'scheduleOnRN', 'scheduleOnUI', 'runOnJS', 'runOnUI', 'withTiming', 'withSpring', 'withDelay', 'withSequence',
  'withRepeat', 'withDecay', 'cancelAnimation', 'interpolate', 'interpolateColor', 'clamp',
]);

function sourceFiles(folder) {
  const found = [];
  for (const name of readdirSync(folder)) {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) {
      if (name !== '__tests__') found.push(...sourceFiles(path));
    } else if (/\.tsx?$/.test(name) && !name.endsWith('.d.ts')) {
      found.push(path);
    }
  }
  return found;
}

/** Compiles one file as Metro does for the iPhone and returns the JavaScript. */
function compileForIos(path, text) {
  return transformSync(text, {
    filename: path,
    cwd: root,
    // The project has no Babel config file: Expo then uses its preset on its own, and so does this script.
    babelrc: false,
    configFile: false,
    presets: [expoPreset],
    caller: { name: 'metro', bundler: 'metro', platform: 'ios', isDev: true, isServer: false, supportsStaticESM: false },
  }).code;
}

/** The text of every worklet in a compiled file. The build stores it as `..._init_data = { code: "..." }`. */
function workletTexts(compiled) {
  const texts = [];
  const pattern = /_init_data=\{code:"((?:[^"\\]|\\.)*)"/g;
  let match;
  while ((match = pattern.exec(compiled))) texts.push(JSON.parse(`"${match[1]}"`));
  return texts;
}

/** `clampProgress_liftTs1` is the worklet `clampProgress`. `LiftControlTsx5` has no name of its own. */
function ownName(compiledName) {
  return compiledName.replace(/_[A-Za-z0-9]+Tsx?\d+$/, '');
}

/** Everything the checks need to know about one worklet. */
function analyse(text) {
  const ast = parse(text, { sourceType: 'script' });
  const info = { name: '', captured: [], parameters: [], defaultUses: [], free: [], called: [] };
  traverse(ast, {
    FunctionExpression(path) {
      // Only the outermost function is the worklet.
      if (path.parentPath.parentPath?.isProgram() !== true) return;
      info.name = path.node.id?.name ?? '(no name)';

      // The captured names: `const [a, b] = this.__closure;`
      const first = path.node.body.body[0];
      const declarator = first?.type === 'VariableDeclaration' ? first.declarations[0] : null;
      if (declarator?.id.type === 'ArrayPattern' && declarator.init?.type === 'MemberExpression' && declarator.init.property.name === '__closure') {
        info.captured = declarator.id.elements.map((element) => element.name);
      }

      // The parameters, and the names their default values use.
      const earlier = new Set();
      path.get('params').forEach((parameter) => {
        if (parameter.isAssignmentPattern()) {
          const uses = new Set();
          const right = parameter.get('right');
          if (right.isIdentifier()) uses.add(right.node.name);
          right.traverse({
            Identifier(inner) {
              if (inner.isReferencedIdentifier()) uses.add(inner.node.name);
            },
          });
          for (const used of uses) {
            if (!earlier.has(used) && !BUILT_IN.has(used)) info.defaultUses.push(used);
          }
        }
        for (const bound of Object.keys(parameter.getBindingIdentifiers())) {
          earlier.add(bound);
          info.parameters.push(bound);
        }
      });

      // Names that are used but declared nowhere in the worklet, and captured functions that are called.
      const free = new Set();
      const called = new Set();
      path.traverse({
        Identifier(inner) {
          if (!inner.isReferencedIdentifier()) return;
          const name = inner.node.name;
          if (!inner.scope.hasBinding(name, true) && !BUILT_IN.has(name) && name !== info.name) free.add(name);
        },
        CallExpression(inner) {
          const callee = inner.node.callee;
          if (callee.type === 'Identifier' && info.captured.includes(callee.name)) called.add(callee.name);
        },
      });
      info.free = [...free];
      info.called = [...called];
      path.skip();
    },
  });
  return info;
}

// Pass 1: compile and read every worklet.
const worklets = [];
let filesWithWorklets = 0;
for (const folder of ['app', 'src']) {
  for (const path of sourceFiles(join(root, folder))) {
    const text = readFileSync(path, 'utf8');
    // Only files that can contain worklets are compiled.
    if (!/'worklet'|react-native-reanimated|react-native-worklets|react-native-gesture-handler/.test(text)) continue;
    const texts = workletTexts(compileForIos(path, text));
    if (texts.length > 0) filesWithWorklets += 1;
    const file = relative(root, path).replaceAll('\\', '/');
    for (const workletText of texts) worklets.push({ file, ...analyse(workletText) });
  }
}

// Pass 2: the three checks.
const projectWorklets = new Set(worklets.map((worklet) => ownName(worklet.name)));
const problems = [];
for (const worklet of worklets) {
  const where = `${worklet.file}: ${ownName(worklet.name)}`;
  for (const name of worklet.defaultUses) {
    problems.push(
      `${where}: the default value of a parameter uses "${name}". On the phone a default value is worked out before the ` +
        `captured values exist. Read "${name}" inside the function body instead.`,
    );
  }
  for (const name of worklet.free) {
    if (worklet.defaultUses.includes(name)) continue;
    problems.push(`${where}: uses "${name}", which it neither captures nor declares.`);
  }
  for (const name of worklet.called) {
    if (projectWorklets.has(name) || LIBRARY_WORKLETS.has(name)) continue;
    problems.push(
      `${where}: calls "${name}", which is not a worklet. Mark that function with 'worklet', or call it through scheduleOnRN.`,
    );
  }
  if (list) {
    console.log(`${worklet.file}  ${ownName(worklet.name)}(${worklet.parameters.join(', ')})`);
    console.log(`    captures: ${worklet.captured.join(', ') || '(nothing)'}`);
  }
}

console.log(`${worklets.length} worklets in ${filesWithWorklets} files, compiled for iOS.`);
if (worklets.length === 0) {
  console.log('PROBLEM  No worklet was found. The build output may have changed its form; this check needs an update.');
  process.exit(1);
}
if (problems.length > 0) {
  for (const problem of problems) console.log(`PROBLEM  ${problem}`);
  console.log(`${problems.length} problem(s). Each of them would end the app on the iPhone.`);
  process.exit(1);
}
console.log('Every worklet uses only what it can see on the phone.');
