// Checks the iPhone bundle that `npx expo export --platform ios` has written.
//
// The example numbers of the Figma prototype exist in the repository for the tests
// and for the browser bench (src/data/fixtures/prototypeExample.ts). They must not be
// in the app on the phone (specification, section 0.4, rule 6: "never hard-code the
// prototype's example numbers in the app"). The bench data module therefore exists
// twice, and only the web build gets the example (src/data/fixtures/benchData.ts).
//
// This script proves it on the real bundle: names that occur only in the example file
// must not be in it. To show that the search itself works on a compiled bundle, a
// text of the app that must be there is looked for in the same way.
//
//   node tools/check_bundle.mjs <folder of the iOS export>
//
// `npm run verify` runs it right after the export.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const exportDir = process.argv[2];
if (!exportDir) {
  console.log('usage: node tools/check_bundle.mjs <folder of the iOS export>');
  process.exit(1);
}

/** Names that occur only in src/data/fixtures/prototypeExample.ts. */
const MUST_BE_ABSENT = ['peakBeforeDrop', 'levelsOff', 'prototypeExampleTrack'];
/** Texts of the app itself: they prove that the search finds text in this kind of file. */
const MUST_BE_PRESENT = ['Sketch your build-up', 'Hear the difference first'];

function bundleFiles(folder) {
  const found = [];
  for (const name of readdirSync(folder)) {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) found.push(...bundleFiles(path));
    else if (/\.(hbc|js)$/.test(name)) found.push(path);
  }
  return found;
}

const files = bundleFiles(exportDir);
if (files.length === 0) {
  console.log(`PROBLEM  No bundle found in ${exportDir}. Run the iOS export first.`);
  process.exit(1);
}

// A compiled bundle keeps its texts as plain bytes, so they can be searched as text.
const content = files.map((file) => readFileSync(file).toString('latin1')).join('\n');
const megabytes = (content.length / 1e6).toFixed(1);
let problems = 0;

for (const text of MUST_BE_PRESENT) {
  if (!content.includes(text)) {
    console.log(`PROBLEM  "${text}" was not found. The search does not work on this bundle, so nothing is proven.`);
    problems += 1;
  }
}
for (const name of MUST_BE_ABSENT) {
  if (content.includes(name)) {
    console.log(`PROBLEM  "${name}" is in the iPhone bundle: the example numbers of the prototype are bundled.`);
    problems += 1;
  }
}

console.log(`${files.length} bundle file(s), ${megabytes} MB, searched.`);
if (problems > 0) process.exit(1);
console.log('The iPhone bundle contains the app\'s texts and none of the prototype\'s example data.');
