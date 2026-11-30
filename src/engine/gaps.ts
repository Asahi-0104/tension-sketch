// Gaps and zones (specification, section 9.4).
//
//   gap[b]   = C[b] - T[b]          how far the curve is above the track in bar b
//   short[b] = gap[b] > TOL         the track falls short in bar b
//   zones    = every maximal run of consecutive short bars
//
// Nothing here assumes the last four bars. A zone can be one bar, any run of bars, or all 16.

import { LAST_BAR, TOL } from './constants';
import type { Zone } from './types';

/** gap[b] for every bar. `curve` and `track` are 16 values each; entry 0 is bar 1. */
export function gaps(curve: number[], track: number[]): number[] {
  return curve.map((value, index) => value - track[index]);
}

/** Every maximal run of bars where the curve is more than `tol` points above the track. */
export function findZones(curve: number[], track: number[], tol: number = TOL): Zone[] {
  const zones: Zone[] = [];
  let start: number | null = null;
  const gap = gaps(curve, track);
  for (let index = 0; index < gap.length; index++) {
    const short = gap[index] > tol;
    if (short && start === null) start = index + 1;
    if (!short && start !== null) {
      zones.push({ start, end: index });
      start = null;
    }
  }
  if (start !== null) zones.push({ start, end: gap.length });
  return zones;
}

/** The size of a zone: the sum of its gaps. */
export function zoneArea(zone: Zone, curve: number[], track: number[]): number {
  let area = 0;
  for (let bar = zone.start; bar <= zone.end; bar++) {
    area += curve[bar - 1] - track[bar - 1];
  }
  return area;
}

/** The zone with the largest area. If two are equal, the later one. null when there is no zone. */
export function primaryZone(zones: Zone[], curve: number[], track: number[]): Zone | null {
  let best: Zone | null = null;
  let bestArea = -Infinity;
  for (const zone of zones) {
    const area = zoneArea(zone, curve, track);
    if (area >= bestArea) {
      best = zone;
      bestArea = area;
    }
  }
  return best;
}

/** The zone that contains a bar, or null. Used when a gap on the chart is tapped. */
export function zoneAtBar(zones: Zone[], bar: number): Zone | null {
  return zones.find((zone) => bar >= zone.start && bar <= zone.end) ?? null;
}

export function sameZone(a: Zone | null, b: Zone | null): boolean {
  if (a === null || b === null) return a === b;
  return a.start === b.start && a.end === b.end;
}

/**
 * True when the zone reaches the last bar. The three moves change bars 13 to 16, so
 * the Lift sheet names them for such a zone ("3 ways to fill it: chords, bass or FX")
 * and names hi-hats and melody for any other. Listen, the moves and Build follow
 * every lift, whichever zone it was (the team's decision of 2026-11-29).
 */
export function zoneIncludesLastBar(zone: Zone): boolean {
  return zone.end === LAST_BAR;
}

/** The three possible results of comparing a curve with a track. */
export type CompareResult = 'gap' | 'above' | 'matches';

/**
 * - 'gap':     at least one zone.
 * - 'above':   no zone, and the track is at or above the curve in every bar.
 * - 'matches': no zone, and the track is below the curve in at least one bar (but within TOL).
 */
export function compareResult(curve: number[], track: number[], tol: number = TOL): CompareResult {
  if (findZones(curve, track, tol).length > 0) return 'gap';
  const trackBelowSomewhere = curve.some((value, index) => track[index] < value);
  return trackBelowSomewhere ? 'matches' : 'above';
}
