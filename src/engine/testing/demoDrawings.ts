// The three drawings of the demo (requirement 6, specification section 14.3), on house_loop_v3:
//   1. a steady rise that peaks right before the drop   ->  a gap in the last 4 bars
//   2. an early peak around bar 8, a dip, a moderate rise ->  a gap in bars 5 to 8
//   3. a gentle rise that stays below the track           ->  no gap
// Each is a list of corner points: [position in bars, 0 = left edge, 16 = the drop; tension 0 to 100].
// The unit test draws hundreds of rough versions of each. docs/DEMO_SCRIPT.md describes
// the same three drawings in words, for a finger.

import type { Drawing } from './roughDrawing';

export const DEMO_DRAWINGS: Record<'lastFour' | 'earlyPeak' | 'gentle', Drawing> = {
  // Start low, reach the middle grid line around bar 9, then climb more steeply:
  // pass the "13" tick at about 80 and end near the top at the drop.
  lastFour: [
    [0, 40],
    [8, 56],
    [12, 80],
    [16, 96],
  ],
  // Stay low for four bars, climb steeply at bar 5 to a peak just before bar 9,
  // drop back at bar 9, then rise moderately to about 70.
  earlyPeak: [
    [0, 44],
    [3.6, 52],
    [4.6, 72],
    [7.6, 88],
    [8.4, 56],
    [16, 70],
  ],
  // One straight, shallow line from about 32 to about 58.
  gentle: [
    [0, 32],
    [16, 58],
  ],
};
