// Requirement 6: "We will run it on house_loop_v3 and show that its numbers match the
// chart in the app." The Dev checks screen prints the tension data as a table. These
// tests check its layout, and that it equals, line for line, what tools/audio/check.py
// prints on the computer.
//
// The comparison with the script needs the script's output. `npm run verify` runs
// check.py, saves its output, and then runs this file with CHECK_OUTPUT_FILE set.
// Without that variable (a plain `npm test`) the comparison is skipped.

// Jest runs in Node, so this test may read a file. The app itself never does.
import { existsSync, readFileSync } from 'fs';

import { TRACKS } from '@/data/catalogue';
import { prototypeExampleTrack } from '@/data/fixtures/prototypeExample';

import { moveCode, tensionTable } from '../dataTable';

describe('the tension data table', () => {
  test('the layout: a label of 8 characters, then numbers right-aligned in 4', () => {
    expect(tensionTable(prototypeExampleTrack)).toEqual([
      '== house_loop_v3  124 BPM  A minor  Am F C G ==',
      'bar        1   2   3   4   5   6   7   8   9  10  11  12  13  14  15  16',
      'hihats     7   9  11  13  15  17  20  22  24  26  28  30  30  30  30  30',
      'bass      12  12  12  12  12  12  12  12  12  12  12  12  12  12  12  12',
      'melody    11  11   9   9  10  11  10   9   9  11  11  10   9   9  11  11',
      'chords    19  22  20  24  19  22  20  24  19  22  20  24  19  22  20  24',
      'total     49  54  52  58  56  62  62  67  64  71  71  76  70  73  73  77',
      'moves     13  14  15  16',
      '---       70  73  73  77',
      'c--       70  73  73  83',
      '-b-       72  76  77  82',
      '--s       72  77  79  84',
      'cb-       72  76  77  88',
      'c-s       72  77  79  90',
      '-bs       74  80  83  89',
      'cbs       74  80  83  95',
    ]);
  });

  test('move codes', () => {
    expect(moveCode({ chord: false, bass: false, sweep: false })).toBe('---');
    expect(moveCode({ chord: true, bass: false, sweep: true })).toBe('c-s');
    expect(moveCode({ chord: true, bass: true, sweep: true })).toBe('cbs');
  });

  const outputFile = process.env.CHECK_OUTPUT_FILE;
  const compare = outputFile && existsSync(outputFile) ? test : test.skip;

  compare('every track: the app prints exactly the table that check.py prints', () => {
    const output = readFileSync(outputFile as string, 'utf8')
      .split(/\r?\n/)
      .map((line: string) => line.trimEnd());
    for (const track of TRACKS) {
      const table = tensionTable(track);
      const start = output.indexOf(table[0]);
      // The header line of this track must be in the script output...
      expect(start).toBeGreaterThanOrEqual(0);
      // ...followed by exactly the same lines.
      expect(output.slice(start, start + table.length)).toEqual(table);
    }
  });
});
