// Tests of the drawn curve (specification, sections 9.2 and 9.8).

import { SAMPLES, UNDO_STEPS } from '../constants';
import {
  barValues,
  commitCurve,
  emptyCurve,
  emptySamples,
  eraseStroke,
  finishStroke,
  hasInk,
  isComplete,
  penStroke,
  samplesFromBars,
  undoCurve,
  type CurvePoint,
} from '../curve';
import { chartGeometry, xToSamplePos, yToValue } from '../geometry';
import type { Samples } from '../types';

const g = chartGeometry('sketch', 322);

/** Turns a pixel position on the sketch canvas into a curve point, as the canvas does. */
function at(x: number, y: number): CurvePoint {
  return { pos: xToSamplePos(g, x), value: yToValue(g, y) };
}

/** Draws one stroke through pixel points and finishes it, as lifting the finger does. */
function draw(samples: Samples, pixels: [number, number][]): Samples {
  let next = samples;
  let previous: CurvePoint | null = null;
  for (const [x, y] of pixels) {
    const point = at(x, y);
    next = penStroke(next, previous, point);
    previous = point;
  }
  return finishStroke(next);
}

describe('pen', () => {
  test('a straight stroke from bottom left to top right gives 16 rising values from near 0 to near 100', () => {
    const samples = draw(emptySamples(), [
      [0, g.baselineY],
      [g.dropX, g.plotTop],
    ]);
    expect(isComplete(samples)).toBe(true);
    const bars = barValues(samples) as number[];
    expect(bars).toHaveLength(16);
    expect(bars[0]).toBeLessThanOrEqual(6);
    expect(bars[15]).toBeGreaterThanOrEqual(94);
    for (let i = 1; i < bars.length; i++) expect(bars[i]).toBeGreaterThan(bars[i - 1]);
  });

  test('a fast stroke with only two touch points leaves no holes', () => {
    const samples = draw(emptySamples(), [
      [10, 200],
      [280, 40],
    ]);
    expect(samples.every((sample) => sample !== null)).toBe(true);
  });

  test('a stroke from bar 3 to bar 12 is extended flat to both edges', () => {
    const startX = 2.5 * g.barWidth; // middle of bar 3
    const endX = 11.5 * g.barWidth; // middle of bar 12
    const samples = draw(emptySamples(), [
      [startX, 180],
      [endX, 60],
    ]);
    expect(isComplete(samples)).toBe(true);
    const bars = barValues(samples) as number[];
    // Bars 1 and 2 repeat the first drawn value, bars 13 to 16 the last one.
    expect(bars[0]).toBe(Math.round(yToValue(g, 180)));
    expect(bars[1]).toBe(bars[0]);
    expect(bars[15]).toBe(Math.round(yToValue(g, 60)));
    expect(bars[12]).toBe(bars[15]);
    expect(bars[13]).toBe(bars[15]);
  });

  test('values stay within 0 to 100 when the finger leaves the canvas', () => {
    const samples = draw(emptySamples(), [
      [-50, 900],
      [150, -300],
      [600, 500],
    ]);
    for (const sample of samples) {
      expect(sample).not.toBeNull();
      expect(sample as number).toBeGreaterThanOrEqual(0);
      expect(sample as number).toBeLessThanOrEqual(100);
    }
  });

  test('a new stroke overwrites only the part it passes over', () => {
    const first = draw(emptySamples(), [
      [0, 120],
      [g.dropX, 120],
    ]);
    const levelBefore = first[0] as number;
    // Second stroke over bars 9 to 12 only, higher up.
    const second = draw(first, [
      [8 * g.barWidth + 1, 40],
      [12 * g.barWidth - 1, 40],
    ]);
    const bars = barValues(second) as number[];
    expect(bars[0]).toBe(Math.round(levelBefore));
    expect(bars[7]).toBe(Math.round(levelBefore));
    expect(bars[9]).toBe(Math.round(yToValue(g, 40)));
    expect(bars[13]).toBe(Math.round(levelBefore));
  });

  test('moving back to the left overwrites what was there: the latest input wins', () => {
    let samples = emptySamples();
    const a = at(100, 150);
    const b = at(200, 150);
    const c = at(100, 50);
    samples = penStroke(samples, null, a);
    samples = penStroke(samples, a, b);
    samples = penStroke(samples, b, c);
    samples = finishStroke(samples);
    // The sample under x = 100 now holds the value of the last pass.
    const index = Math.floor(xToSamplePos(g, 100));
    expect(samples[index]).toBeCloseTo(yToValue(g, 50), 5);
  });

  test('a very short stroke (a tap) gives a complete flat curve', () => {
    const samples = draw(emptySamples(), [[150, 100]]);
    expect(isComplete(samples)).toBe(true);
    const bars = barValues(samples) as number[];
    expect(new Set(bars).size).toBe(1);
  });

  test('flat, falling and zigzag strokes all give a complete curve', () => {
    const flat = draw(emptySamples(), [[0, 100], [g.dropX, 100]]);
    const falling = draw(emptySamples(), [[0, 40], [g.dropX, 200]]);
    const zigzag = draw(emptySamples(), [[0, 200], [60, 40], [120, 200], [180, 40], [240, 200], [g.dropX, 40]]);
    for (const samples of [flat, falling, zigzag]) {
      expect(isComplete(samples)).toBe(true);
      expect(barValues(samples)).toHaveLength(16);
    }
    const fallingBars = barValues(falling) as number[];
    expect(fallingBars[0]).toBeGreaterThan(fallingBars[15]);
  });
});

describe('eraser, complete, bar values', () => {
  test('an empty curve has no ink and no bar values', () => {
    const samples = emptySamples();
    expect(samples).toHaveLength(SAMPLES);
    expect(hasInk(samples)).toBe(false);
    expect(isComplete(samples)).toBe(false);
    expect(barValues(samples).every((value) => value === null)).toBe(true);
  });

  test('the eraser makes a hole, and the curve is incomplete until it is redrawn', () => {
    const full = draw(emptySamples(), [[0, 150], [g.dropX, 50]]);
    const from = at(5 * g.barWidth, 0);
    const to = at(7 * g.barWidth, 0);
    const erased = eraseStroke(eraseStroke(full, null, from), from, to);
    expect(isComplete(erased)).toBe(false);
    const bars = barValues(erased);
    expect(bars[5]).toBeNull(); // bar 6
    expect(bars[0]).not.toBeNull();
    expect(bars[15]).not.toBeNull();
    // Drawing over the hole completes the curve again.
    const redrawn = draw(erased, [[4.5 * g.barWidth, 100], [7.5 * g.barWidth, 90]]);
    expect(isComplete(redrawn)).toBe(true);
  });

  test('a bar value is the rounded mean of its four samples', () => {
    const samples = emptySamples();
    samples[0] = 10;
    samples[1] = 11;
    samples[2] = 12;
    samples[3] = 14;
    expect(barValues(samples)[0]).toBe(12); // 11.75 rounds to 12
    expect(barValues(samples)[1]).toBeNull();
  });

  test('samplesFromBars gives back exactly the bar values it was built from', () => {
    const rising = [50, 51, 53, 55, 57, 60, 62, 65, 69, 72, 76, 79, 83, 87, 91, 95];
    expect(barValues(samplesFromBars(rising))).toEqual(rising);
    // Also next to a sharp peak (the early-peak curve of the prototype).
    const peak = [49, 53, 55, 60, 70, 78, 83, 86, 60, 64, 68, 71, 70, 72, 73, 76];
    expect(barValues(samplesFromBars(peak))).toEqual(peak);
  });
});

describe('undo', () => {
  test('undo restores the samples from before the last stroke, step by step', () => {
    let state = emptyCurve();
    const first = draw(state.samples, [[0, 150], [g.dropX, 150]]);
    state = commitCurve(state, first, UNDO_STEPS);
    const second = draw(state.samples, [[0, 50], [g.dropX, 50]]);
    state = commitCurve(state, second, UNDO_STEPS);
    expect(state.undo).toHaveLength(2);

    state = undoCurve(state);
    expect(state.samples).toEqual(first);
    state = undoCurve(state);
    expect(hasInk(state.samples)).toBe(false);
    // Nothing left to undo: the state stays as it is.
    expect(undoCurve(state)).toBe(state);
  });

  test('clear can be undone, and at least 10 steps are kept', () => {
    let state = emptyCurve();
    for (let i = 0; i < 30; i++) {
      state = commitCurve(state, draw(state.samples, [[0, 200 - i * 5], [g.dropX, 100]]), UNDO_STEPS);
    }
    expect(state.undo.length).toBe(UNDO_STEPS);
    expect(UNDO_STEPS).toBeGreaterThanOrEqual(10);
    const beforeClear = state.samples;
    state = commitCurve(state, emptySamples(), UNDO_STEPS);
    expect(hasInk(state.samples)).toBe(false);
    state = undoCurve(state);
    expect(state.samples).toEqual(beforeClear);
  });
});
