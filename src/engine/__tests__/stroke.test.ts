// Strokes as a finger makes them (found in the team's first test on the iPhone):
// the finger runs on past the drop line, or comes down along the drop the app has drawn.
// "The user does not draw the tail" (specification, section 9.2), so the end of the
// curve must stay where the stroke reached the drop.

import { SAMPLES } from '../constants';
import { barValues, emptySamples, finishStroke, isComplete, samplesFromBars, startStroke, strokeStep } from '../curve';
import type { Samples } from '../types';

type P = [pos: number, value: number];

/** Points on the straight line from `a` to `b`, as close together as a finger reports them. */
function line(a: P, b: P, steps = 40): P[] {
  const points: P[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    points.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
  }
  return points;
}

/** Runs a whole stroke through the engine, as the sketch canvas does. */
function stroke(points: P[], start: Samples = emptySamples(), erasing = false) {
  let samples = start;
  let state = startStroke();
  for (const [pos, value] of points) {
    const step = strokeStep(samples, state, { pos, value }, erasing);
    samples = step.samples;
    state = step.state;
  }
  // The canvas extends a pen stroke flat to the edges when the finger lifts.
  return { samples: erasing || !state.drew ? samples : finishStroke(samples), state };
}

const rise = line([0, 50], [SAMPLES, 96]);
const clean = stroke(rise).samples;

describe('the end of a rising stroke', () => {
  test('the plain stroke ends near the top', () => {
    expect(isComplete(clean)).toBe(true);
    expect(barValues(clean)[15] as number).toBeGreaterThanOrEqual(94);
  });

  test('running on past the drop line and coming down behind it changes nothing', () => {
    const result = stroke([...rise, [68, 96], [68, 60], [68, 20], [72, 20]]);
    expect(result.samples).toEqual(clean);
  });

  test('coming down along the drop, a little to its left, changes nothing', () => {
    const result = stroke([...rise, [63.4, 60], [63.4, 20]]);
    expect(result.samples).toEqual(clean);
  });

  test('wandering after the drop and coming back changes nothing', () => {
    const result = stroke([...rise, [70, 70], [62, 30], [56, 10], [40, 0]]);
    expect(result.samples).toEqual(clean);
    expect(result.state.arrived).toBe(true);
  });

  test('reaching the last sample counts, also without touching the line itself', () => {
    const result = stroke([...line([0, 50], [63.5, 96]), [63.5, 20]]);
    expect(result.samples[SAMPLES - 1]).toBeCloseTo(96, 5);
    expect(barValues(result.samples)[15] as number).toBeGreaterThanOrEqual(94);
  });

  test('a fast move across the drop line gives the last sample the value at the crossing', () => {
    // From position 56 at 80 to position 72 at 100: half way, at the drop line, the value is 90.
    const result = stroke([[56, 80], [72, 100]]);
    expect(result.samples[SAMPLES - 1]).toBeCloseTo(90, 5);
    expect(result.samples[60]).toBeCloseTo(80 + (4.5 / 8) * 10, 5);
  });
});

describe('strokes that are not the tail', () => {
  test('a line that falls to a low ending keeps its low ending', () => {
    const bars = barValues(stroke(line([0, 90], [SAMPLES, 20])).samples);
    expect(bars[0] as number).toBeGreaterThan(85);
    expect(bars[15] as number).toBeLessThan(26);
  });

  test('a second stroke can change the last bars after the first one reached the drop', () => {
    const second = stroke(line([48, 30], [SAMPLES, 30]), clean).samples;
    const bars = barValues(second);
    expect(bars.slice(12)).toEqual([30, 30, 30, 30]);
    expect(bars[11]).toBe(barValues(clean)[11]);
  });

  test('a stroke that starts right of the drop line draws from the line leftwards', () => {
    const points: P[] = [[68, 80], ...line([64, 78], [0, 40])];
    // The first point lies in the tail strip: nothing is drawn yet.
    const first = strokeStep(emptySamples(), startStroke(), { pos: 68, value: 80 }, false);
    expect(first.state.drew).toBe(false);
    expect(first.samples.every((sample) => sample === null)).toBe(true);
    const result = stroke(points);
    expect(isComplete(result.samples)).toBe(true);
    expect(result.state.arrived).toBe(false);
    expect(result.samples[SAMPLES - 1] as number).toBeGreaterThan(74);
    expect(barValues(result.samples)[0] as number).toBeLessThan(44);
  });

  test('a stroke that starts in the last sample and goes left is drawn', () => {
    const result = stroke(line([63.6, 70], [20, 30]));
    expect(result.state.arrived).toBe(false);
    expect(result.samples[SAMPLES - 1]).toBeCloseTo(70, 5);
    expect(result.samples[20]).toBeCloseTo(30, 5);
  });

  test('a tap in the tail strip draws nothing', () => {
    const result = stroke([[68, 60]]);
    expect(result.state.drew).toBe(false);
    expect(result.samples.every((sample) => sample === null)).toBe(true);
  });
});

describe('the edges', () => {
  test('left of bar 1 nothing is drawn, and the first sample gets the value at the crossing', () => {
    // From position 10 at 50 to position -4 at 90: at position 0 the value is 50 + 40 * 10 / 14.
    const result = stroke([[10, 50], [-4, 90], [-8, 0], [-12, 100]]);
    expect(result.samples[0]).toBeCloseTo(50 + (40 * 10) / 14, 5);
  });

  test('one move across the whole chart draws all of it', () => {
    // From position -5 at 10 to position 70 at 85: one point of tension per sample.
    const result = stroke([[-5, 10], [70, 85]]);
    expect(isComplete(result.samples)).toBe(true);
    expect(result.samples[0]).toBeCloseTo(15, 5);
    expect(result.samples[SAMPLES - 1]).toBeCloseTo(79, 5);
    expect(result.samples[32]).toBeCloseTo(10 + 37.5, 5);
    expect(result.state.arrived).toBe(true);
  });

  test('the eraser is not stopped at the drop, and erases only on the bars', () => {
    const full = samplesFromBars(new Array(16).fill(50));
    const result = stroke([[60, 50], [70, 50], [58, 50]], full, true);
    for (let i = 58; i < SAMPLES; i++) expect(result.samples[i]).toBeNull();
    expect(result.samples[57]).not.toBeNull();
    expect(result.state.arrived).toBe(false);
  });
});
