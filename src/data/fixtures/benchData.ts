// The bench data as the iPhone (and Jest) sees it: there is none.
//
// The browser bench can swap house_loop_v3 for the example numbers of the Figma
// prototype, to compare a screen with its Figma frame. Those numbers must not be in
// the app on the phone (specification, section 0.4, rule 6). So this module exists
// twice: `benchData.web.ts` holds the example for the web build that the bench runs,
// and this file, which every other build uses, holds nothing. The bundler picks the
// file by its ending, so the phone's bundle never contains the example numbers.

import type { TrackData } from '@/engine/types';

/** The example track of the prototype. Only the web bench has it. */
export const benchTrack: TrackData | null = null;

/** The four curves the prototype shows, as 16 bar values each. Only the web bench has them. */
export const benchCurves: Record<string, readonly number[]> | null = null;
