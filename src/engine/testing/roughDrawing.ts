// Simulated hand drawing, for tests only (specification, section 14.3).
// Nobody can draw on a phone during the build, so the tests draw instead: they take
// an "ideal" drawing and make many rough versions of it, the way a finger would
// (a little shifted, stretched, too high or too low, wobbly, started late or ended early),
// and pass each one through the same pen code the sketch canvas uses.

import { emptySamples, finishStroke, penStroke, type CurvePoint } from '../curve';
import { chartGeometry, valueToY, xToSamplePos, yToValue } from '../geometry';
import type { Samples } from '../types';

/** A drawing as corner points: [position in bars from 0 (left edge) to 16 (the drop), tension 0 to 100]. */
export type Drawing = [number, number][];

/** How rough the simulated hand is. */
export interface Roughness {
  /** Whole drawing moved left or right, in bars. */
  shiftBars: number;
  /** Whole drawing stretched or squeezed horizontally, as a fraction (0.05 is 5%). */
  stretch: number;
  /** Whole drawing too high or too low, in tension points. */
  offset: number;
  /** Slow wobble of the hand, in tension points. */
  wobble: number;
  /** Quick shake from touch point to touch point, in tension points. */
  jitter: number;
  /** The stroke may start this many bars late and end this many bars early. */
  trim: number;
}

/** A hand that aims at the bar numbers and grid lines but is not exact. */
export const TYPICAL_HAND: Roughness = { shiftBars: 0.3, stretch: 0.04, offset: 3, wobble: 1.5, jitter: 0.8, trim: 0.4 };

/** A small random number generator with a seed, so every test run draws the same curves. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The height of a drawing at a position, by straight lines between its corner points. */
export function drawingAt(drawing: Drawing, bars: number): number {
  if (bars <= drawing[0][0]) return drawing[0][1];
  for (let i = 1; i < drawing.length; i++) {
    const [x0, y0] = drawing[i - 1];
    const [x1, y1] = drawing[i];
    if (bars <= x1) return y0 + ((bars - x0) / (x1 - x0)) * (y1 - y0);
  }
  return drawing[drawing.length - 1][1];
}

/** Draws the ideal drawing exactly, as one stroke, and returns the 64 samples. */
export function drawExactly(drawing: Drawing): Samples {
  return drawRoughly(drawing, { shiftBars: 0, stretch: 0, offset: 0, wobble: 0, jitter: 0, trim: 0 }, () => 0.5);
}

/**
 * Draws one rough version of a drawing as a single stroke of about 70 touch points,
 * through the real pixel geometry of the sketch canvas and the real pen code.
 */
export function drawRoughly(drawing: Drawing, hand: Roughness, random: () => number): Samples {
  const g = chartGeometry('sketch', 322);
  const between = (amount: number) => (random() * 2 - 1) * amount;

  const shift = between(hand.shiftBars);
  const stretch = 1 + between(hand.stretch);
  const offset = between(hand.offset);
  const phaseA = random() * Math.PI * 2;
  const phaseB = random() * Math.PI * 2;
  const startBars = random() * hand.trim;
  const endBars = 16 - random() * hand.trim;

  let samples = emptySamples();
  let previous: CurvePoint | null = null;
  const touches = 70;
  for (let i = 0; i <= touches; i++) {
    const bars = startBars + ((endBars - startBars) * i) / touches;
    // Where on the ideal drawing this touch point aims at.
    const aim = 8 + (bars - 8 - shift) / stretch;
    const wobble = hand.wobble * (0.6 * Math.sin(bars * 0.9 + phaseA) + 0.4 * Math.sin(bars * 2.3 + phaseB));
    const value = drawingAt(drawing, aim) + offset + wobble + between(hand.jitter);
    // To pixels and back, as a real touch goes.
    const x = (bars / 16) * g.dropX;
    const y = valueToY(g, value);
    const point: CurvePoint = { pos: xToSamplePos(g, x), value: yToValue(g, y) };
    samples = penStroke(samples, previous, point);
    previous = point;
  }
  return finishStroke(samples);
}
