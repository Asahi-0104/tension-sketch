// The bench data for the web build, which the browser bench runs: the example
// numbers of the Figma prototype. See `benchData.ts` for why this module exists twice.

import type { TrackData } from '@/engine/types';

import { prototypeCurves, prototypeExampleTrack } from './prototypeExample';

export const benchTrack: TrackData | null = prototypeExampleTrack;

export const benchCurves: Record<string, readonly number[]> | null = prototypeCurves;
