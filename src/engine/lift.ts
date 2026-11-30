// Lift (specification, section 9.5): dragging the top of the track up to the curve
// inside the selected zone. `progress` goes from 0 (the track as it is) to 1 (on the curve).
//
//   lifted[b] = T[b] + p * max(0, gap[b])     for the bars of the zone
//   lifted[b] = T[b]                          for every other bar
//   toAdd     = round(p * (C[e] - T[e]))      e is the last bar of the zone
//
// The zone is a parameter, so this works on any bars.

import { SNAP } from './constants';
import type { Zone } from './types';

export function clampProgress(progress: number): number {
  'worklet';
  return progress < 0 ? 0 : progress > 1 ? 1 : progress;
}

/** The track totals with the zone lifted by `progress`. Only the zone's bars change. */
export function liftedTotals(track: number[], curve: number[], zone: Zone, progress: number): number[] {
  'worklet';
  const p = clampProgress(progress);
  const lifted: number[] = [];
  for (let index = 0; index < track.length; index++) {
    const bar = index + 1;
    const gap = curve[index] - track[index];
    const inZone = bar >= zone.start && bar <= zone.end;
    lifted.push(inZone ? track[index] + p * Math.max(0, gap) : track[index]);
  }
  return lifted;
}

/** The number on the handle pill: how many points the lift adds in the last bar of the zone. */
export function toAdd(track: number[], curve: number[], zone: Zone, progress: number): number {
  'worklet';
  const index = zone.end - 1;
  return Math.round(clampProgress(progress) * (curve[index] - track[index]));
}

/**
 * On release the handle snaps to the curve at 90% or more. Otherwise it stays where it was left.
 *
 * `snap` is optional and gets its value inside the body, not as `snap = SNAP` in the
 * parameter list. This function runs on the UI thread of the phone. There, a default
 * value in the parameter list is worked out before the function can see the constants
 * of this file, and the app stops. `tools/check_worklets.mjs` checks every worklet for this.
 */
export function releaseProgress(progress: number, snap?: number): number {
  'worklet';
  const limit = snap === undefined ? SNAP : snap;
  const p = clampProgress(progress);
  return p >= limit ? 1 : p;
}

/** The bar whose centre the handle sits on is the horizontal middle of the zone (may be between two bars). */
export function zoneCentreBar(zone: Zone): number {
  'worklet';
  return (zone.start + zone.end) / 2;
}
