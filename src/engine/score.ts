// The track's tension (specification, section 9.3).
//
// Each layer has a tension value in every bar. The track's total in a bar is the
// layers' values added together, and the score is that total as a whole number
// from 0 to 100. That is the whole calculation (requirement 7).

import { BARS } from './constants';
import { LAYER_ORDER, type ChartLayerId, type MovesOn, type TrackData } from './types';

/** One layer of a stacked chart: its id and its 16 values. */
export interface LayerSeries {
  id: ChartLayerId;
  values: number[];
}

/**
 * The five layer series (hi-hats, bass, melody, chords, FX), bottom to top,
 * with the switched-on moves applied.
 * - The chord and bass moves replace the values of their own layer.
 * - The sweep adds the FX layer, which is 0 everywhere without it.
 */
export function layerSeries(track: TrackData, movesOn: MovesOn): LayerSeries[] {
  return LAYER_ORDER.map((id) => {
    const activeMove = track.moves.find((move) => move.layer === id && movesOn[move.id]);
    if (activeMove) return { id, values: activeMove.after };
    const layer = track.layers.find((candidate) => candidate.id === id);
    return { id, values: layer ? layer.values : new Array<number>(BARS).fill(0) };
  });
}

/** One band of a stacked chart: a layer's own values, and where its bottom and top edges lie. */
export interface StackedBand<T extends { values: number[] }> {
  layer: T;
  bottom: number[];
  top: number[];
}

/**
 * Stacks series on top of each other, bottom to top. The top edge of each band is
 * the running sum of the bands below it and itself.
 */
export function stackSeries<T extends { values: number[] }>(series: T[]): StackedBand<T>[] {
  const bands: StackedBand<T>[] = [];
  for (const layer of series) {
    const bottom = bands.length > 0 ? bands[bands.length - 1].top : layer.values.map(() => 0);
    const top = layer.values.map((value, index) => bottom[index] + value);
    bands.push({ layer, bottom, top });
  }
  return bands;
}

/** T[b]: the sum of all layers in each bar. Entry 0 is bar 1. */
export function trackTotals(track: TrackData, movesOn: MovesOn): number[] {
  const series = layerSeries(track, movesOn);
  const totals: number[] = [];
  for (let bar = 0; bar < BARS; bar++) {
    totals.push(series.reduce((sum, layer) => sum + layer.values[bar], 0));
  }
  return totals;
}

/** A bar total as a score: a whole number from 0 to 100. */
export function toScore(total: number): number {
  return Math.min(100, Math.max(0, Math.round(total)));
}

/** The tension score of one bar (1 to 16), with the given moves switched on. */
export function scoreAt(track: TrackData, movesOn: MovesOn, bar: number): number {
  return toScore(trackTotals(track, movesOn)[bar - 1]);
}
