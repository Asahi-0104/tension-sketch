// `npm run verify`: every automatic check of the project, in one command (specification, section 16.3).
// The steps run in order and the script stops at the first one that fails.
// It exits with code 0 only when every step passed.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const exportDir = join(root, '.verify', 'ios-export');

const checkOutputFile = join(root, '.verify', 'check_output.txt');

// Each step is one shell command, run from the repository root.
const steps = [
  { name: 'Type check', command: 'npx tsc --noEmit' },
  { name: 'Lint', command: 'npx expo lint' },
  { name: 'Unit tests', command: 'npx jest --ci' },
  // The browser bench and Jest run UI-thread functions with the whole file in scope.
  // The phone does not. This step checks them under the phone's rules.
  { name: 'UI-thread functions as the iPhone runs them', command: 'node tools/check_worklets.mjs' },
  // Rebuilds nothing: it checks the audio files and the data files that are in the repository.
  // Its output is kept, because the next step compares it with what the app shows.
  { name: 'Audio and tension data checks', command: 'python tools/audio/check.py', saveOutputTo: checkOutputFile },
  {
    name: 'Data table in the app equals the script output',
    command: 'npx jest --ci src/engine/__tests__/dataTable.test.ts',
    env: { CHECK_OUTPUT_FILE: checkOutputFile },
  },
  { name: 'Expo project health check', command: 'npx --yes expo-doctor' },
  {
    name: 'iOS bundle export',
    command: `npx expo export --platform ios --output-dir "${exportDir}"`,
    before: () => rmSync(exportDir, { recursive: true, force: true }),
  },
  // The example numbers of the prototype are for tests and the bench only (rule 6 of section 0.4).
  { name: 'iPhone bundle has no example data of the prototype', command: `node tools/check_bundle.mjs "${exportDir}"` },
];

const started = Date.now();
const results = [];

for (const step of steps) {
  console.log(`\n=== verify: ${step.name} ===`);
  console.log(`> ${step.command}`);
  if (step.before) step.before();
  const stepStart = Date.now();
  // CI=1 makes the Expo tools non-interactive, so a check never waits for a key press.
  const run = spawnSync(step.command, {
    cwd: root,
    shell: true,
    // A step whose output is kept is read here and printed below. All others print directly.
    stdio: step.saveOutputTo ? ['inherit', 'pipe', 'inherit'] : 'inherit',
    encoding: 'utf8',
    env: { ...process.env, CI: '1', PYTHONIOENCODING: 'utf-8', ...(step.env || {}) },
  });
  if (step.saveOutputTo) {
    process.stdout.write(run.stdout || '');
    mkdirSync(dirname(step.saveOutputTo), { recursive: true });
    writeFileSync(step.saveOutputTo, run.stdout || '');
  }
  const seconds = ((Date.now() - stepStart) / 1000).toFixed(1);
  const ok = run.status === 0;
  results.push({ name: step.name, ok, seconds });
  if (!ok) {
    console.log(`\n=== verify: FAILED at "${step.name}" (exit code ${run.status}) ===`);
    printSummary();
    process.exit(run.status === null ? 1 : run.status || 1);
  }
}

// The export must have produced a bundle, otherwise the last step proved nothing.
if (!existsSync(join(exportDir, 'metadata.json'))) {
  console.log('\n=== verify: FAILED, the iOS export wrote no metadata.json ===');
  process.exit(1);
}

printSummary();
console.log(`\n=== verify: ALL ${results.length} STEPS PASSED in ${((Date.now() - started) / 1000).toFixed(0)} s ===`);
process.exit(0);

function printSummary() {
  console.log('\nverify summary');
  for (const r of results) {
    console.log(`  ${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  (${r.seconds} s)`);
  }
}
