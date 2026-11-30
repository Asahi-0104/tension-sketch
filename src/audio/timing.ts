// Bars and seconds are converted here and nowhere else (specification, section 11.2).
// A bar is four beats, so one bar lasts 240 / bpm seconds.
// For house_loop_v3 (124 BPM): bar 13 starts at 23.2 s and bar 16 ends at 31.0 s.

import type { Zone } from '@/engine/types';

/** Length of one bar in seconds. */
export function barSeconds(bpm: number): number {
  return 240 / bpm;
}

/** The moment a bar starts, in seconds from the start of the loop. Bars are numbered from 1. */
export function barStart(bar: number, bpm: number): number {
  return (bar - 1) * barSeconds(bpm);
}

/** The moment a bar ends. */
export function barEnd(bar: number, bpm: number): number {
  return bar * barSeconds(bpm);
}

/** The start and end of a run of bars, in seconds. */
export function zoneRange(zone: Zone, bpm: number): { startSec: number; endSec: number } {
  return { startSec: barStart(zone.start, bpm), endSec: barEnd(zone.end, bpm) };
}

/** The bar that is sounding at a position: 1 to `bars`. */
export function barAt(seconds: number, bpm: number, bars: number): number {
  const bar = Math.floor(seconds / barSeconds(bpm)) + 1;
  return Math.min(bars, Math.max(1, bar));
}

/** A position as a fraction of bars from the start: 0 at the start of bar 1, 16 at the drop. */
export function barsAt(seconds: number, bpm: number): number {
  'worklet';
  return (seconds * bpm) / 240;
}
