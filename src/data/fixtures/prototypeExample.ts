// TEST FIXTURE. NOT the app's data.
//
// These are the numbers behind the pictures of the Figma prototype (specification,
// Appendix C). They are used in two places only:
//   1. the unit tests of the engine, and
//   2. the test bench, which draws them to compare a chart with its Figma frame
//      (switched on by the bench itself, in the web build only: see benchData.ts).
// The app's real numbers come from tools/audio/tension.py and live in src/data/tracks.

import type { TrackData } from '@/engine/types';

export const prototypeExampleTrack: TrackData = {
  id: 'house_loop_v3',
  name: 'house_loop_v3',
  bars: 16,
  bpm: 124,
  key: { tonic: 'A', mode: 'minor' },
  chords: ['Am', 'F', 'C', 'G'],
  durationSec: 30.97,
  layers: [
    { id: 'hihats', name: 'Hi-hats', values: [7, 9, 11, 13, 15, 17, 20, 22, 24, 26, 28, 30, 30, 30, 30, 30] },
    { id: 'bass', name: 'Bass', values: [12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12] },
    { id: 'melody', name: 'Melody', values: [11, 11, 9, 9, 10, 11, 10, 9, 9, 11, 11, 10, 9, 9, 11, 11] },
    { id: 'chords', name: 'Chords', values: [19, 22, 20, 24, 19, 22, 20, 24, 19, 22, 20, 24, 19, 22, 20, 24] },
  ],
  moves: [
    {
      id: 'chord',
      layer: 'chords',
      bars: [16, 16],
      after: [19, 22, 20, 24, 19, 22, 20, 24, 19, 22, 20, 24, 19, 22, 20, 30],
      from: 'G',
      to: 'E',
    },
    {
      id: 'bass',
      layer: 'bass',
      bars: [13, 16],
      after: [12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 14, 15, 16, 17],
      note: 'E',
    },
    {
      id: 'sweep',
      layer: 'fx',
      bars: [13, 16],
      after: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 4, 6, 7],
    },
  ],
  generated: { by: 'Appendix C of the specification (test fixture)', constants: {} },
};

/** The four curves the prototype shows on the Sketch screen, as 16 bar values. */
export const prototypeCurves = {
  /** Frames 04, 05, 07, 08: "Peak right before the drop". */
  peakBeforeDrop: [50, 51, 53, 55, 57, 60, 62, 65, 69, 72, 76, 79, 83, 87, 91, 95],
  /** Frames 17 to 20: "First peak at bar 8". Read from frame 17, with bar 8 at 86 as Appendix C says. */
  earlyPeak: [49, 53, 55, 60, 70, 78, 83, 86, 60, 64, 68, 71, 70, 72, 73, 76],
  /** Frames 21 and 22: "A gentle rise". */
  gentleRise: [30, 31, 33, 34, 36, 38, 40, 42, 44, 46, 48, 51, 53, 55, 58, 60],
  /** Frames 23 and 24: "Rises, then levels off". */
  levelsOff: [47, 50, 53, 55, 58, 60, 63, 65, 67, 70, 72, 74, 74, 75, 75, 75],
} as const;
