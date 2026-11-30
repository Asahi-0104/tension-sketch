// One call that compares a drawn curve with a track: the bar values of the curve,
// the track totals, the zones, the result and the primary zone. Screens use this
// instead of doing any tension math themselves.

import { barValues, isComplete } from './curve';
import { compareResult, findZones, primaryZone, type CompareResult } from './gaps';
import { trackTotals } from './score';
import { NO_MOVES, type BarValues, type Samples, type TrackData, type Zone } from './types';

export interface Analysis {
  /** One value per bar, or null where the curve has a hole. Always 16 entries. */
  bars: BarValues;
  /** The 16 curve values when the curve is complete, otherwise null. */
  curve: number[] | null;
  /** The track's total tension in each bar, without moves. */
  totals: number[];
  /** Every gap zone. Empty when the curve is incomplete. */
  zones: Zone[];
  /** The zone with the largest area, selected by default. */
  primary: Zone | null;
  /** null while the curve is incomplete. */
  result: CompareResult | null;
}

export function analyse(track: TrackData, samples: Samples): Analysis {
  const totals = trackTotals(track, NO_MOVES);
  const bars = barValues(samples);
  if (!isComplete(samples)) {
    return { bars, curve: null, totals, zones: [], primary: null, result: null };
  }
  const curve = bars as number[];
  const zones = findZones(curve, totals);
  return {
    bars,
    curve,
    totals,
    zones,
    primary: primaryZone(zones, curve, totals),
    result: compareResult(curve, totals),
  };
}
