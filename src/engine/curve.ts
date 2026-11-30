// The drawn curve (specification, section 9.2).
//
// The curve is stored as 64 samples across bars 1 to 16 (4 per bar). Each sample is a
// tension value from 0 to 100, or null where nothing is drawn. A position along the
// loop is a number from 0 (start of bar 1) to 64 (the drop).
//
// The functions marked 'worklet' are also called by the sketch canvas while the
// finger moves, on the UI thread. The marker is only a hint for the animation
// library; the functions are ordinary TypeScript.

import { BARS, SAMPLES, SAMPLES_PER_BAR } from './constants';
import type { BarValues, Samples } from './types';

/** One touch point, already converted from pixels: where along the loop, and how high. */
export interface CurvePoint {
  /** 0 (start of bar 1) to 64 (the drop). */
  pos: number;
  /** 0 to 100. */
  value: number;
}

export function emptySamples(): Samples {
  'worklet';
  const samples: Samples = [];
  for (let i = 0; i < SAMPLES; i++) samples.push(null);
  return samples;
}

function clamp(value: number, min: number, max: number): number {
  'worklet';
  return value < min ? min : value > max ? max : value;
}

/** The sample a position falls into: 0 to 63. */
export function sampleIndex(pos: number): number {
  'worklet';
  return clamp(Math.floor(pos), 0, SAMPLES - 1);
}

/**
 * Pen: writes the stroke from `from` to `to` into a copy of the samples.
 * Every sample between the two points is filled by straight-line interpolation,
 * so a fast stroke leaves no holes. Moving back to the left overwrites what was there.
 * Pass `from = null` for the first point of a stroke.
 */
export function penStroke(samples: Samples, from: CurvePoint | null, to: CurvePoint): Samples {
  'worklet';
  const next = samples.slice();
  const toIndex = sampleIndex(to.pos);
  const toValue = clamp(to.value, 0, 100);
  if (from !== null) {
    const fromIndex = sampleIndex(from.pos);
    const fromValue = clamp(from.value, 0, 100);
    const low = Math.min(fromIndex, toIndex);
    const high = Math.max(fromIndex, toIndex);
    const span = to.pos - from.pos;
    // The samples strictly between the two touch points lie on the straight line between them.
    for (let i = low + 1; i < high; i++) {
      // How far the centre of sample i lies along the stroke, from 0 (at `from`) to 1 (at `to`).
      const t = clamp((i + 0.5 - from.pos) / span, 0, 1);
      next[i] = fromValue + t * (toValue - fromValue);
    }
  }
  // The sample under the finger takes the finger's value: the newest touch point always wins.
  next[toIndex] = toValue;
  return next;
}

/** Eraser: empties every sample between the two positions. */
export function eraseStroke(samples: Samples, from: CurvePoint | null, to: CurvePoint): Samples {
  'worklet';
  const next = samples.slice();
  const toIndex = sampleIndex(to.pos);
  const fromIndex = from === null ? toIndex : sampleIndex(from.pos);
  const low = Math.min(fromIndex, toIndex);
  const high = Math.max(fromIndex, toIndex);
  for (let i = low; i <= high; i++) next[i] = null;
  return next;
}

// ---------------------------------------------------------------------------
// A stroke as a finger makes it
//
// A finger does not stop exactly on the drop line. It runs on into the strip on the
// right, or it comes down along the drop that the app has just drawn. The strip right
// of the drop line is the release tail, and "the user does not draw the tail"
// (specification, section 9.2). So two rules sit between the touch points and the pen:
//
//   1. Clipping. A touch point outside the bars (right of the drop line, or left of
//      bar 1) draws nothing. Where the finger crosses an edge, the curve gets the
//      value it had at the crossing.
//   2. Arrival. A pen stroke that comes from the left and reaches the last sample
//      is finished: the app draws the drop, and the rest of the movement is ignored.
//      A new stroke can still change the last bars.
//
// Without these, the end of a rising stroke pulled the last bar down, the gap no
// longer included bar 16, and the flow ended before the three moves.
// ---------------------------------------------------------------------------

/**
 * A touch point as the finger reports it. Unlike a CurvePoint its position is not
 * limited to the bars: below 0 is left of bar 1, above 64 is right of the drop line.
 */
export interface RawPoint {
  pos: number;
  value: number;
}

/** What a stroke remembers between two touch points. */
export interface StrokeState {
  /** The previous touch point, or null before the first one. */
  last: RawPoint | null;
  /** True once a pen stroke from the left has reached the drop. */
  arrived: boolean;
  /** True once the stroke has changed at least one sample. */
  drew: boolean;
}

export function startStroke(): StrokeState {
  'worklet';
  return { last: null, arrived: false, drew: false };
}

function isOnCurve(pos: number): boolean {
  'worklet';
  return pos >= 0 && pos <= SAMPLES;
}

/** The point where the straight move from `a` to `b` crosses the position `edge`. */
function crossing(a: RawPoint, b: RawPoint, edge: number): CurvePoint {
  'worklet';
  const t = (edge - a.pos) / (b.pos - a.pos);
  return { pos: edge, value: a.value + t * (b.value - a.value) };
}

/** The edge (0 or 64) nearest to a position outside the bars. */
function nearestEdge(pos: number): number {
  'worklet';
  return pos < 0 ? 0 : SAMPLES;
}

/**
 * The part of the move from `from` to `to` that lies on the bars, or null when none does.
 * `entered` is true when the move came in from outside: then `from` is the crossing point.
 */
export function clipMove(
  from: RawPoint | null,
  to: RawPoint,
): { from: CurvePoint | null; to: CurvePoint; entered: boolean } | null {
  'worklet';
  const toInside = isOnCurve(to.pos);
  if (from === null) {
    // The first point of a stroke.
    return toInside ? { from: null, to: { pos: to.pos, value: to.value }, entered: false } : null;
  }
  const fromInside = isOnCurve(from.pos);
  if (fromInside && toInside) {
    return { from: { pos: from.pos, value: from.value }, to: { pos: to.pos, value: to.value }, entered: false };
  }
  if (fromInside && !toInside) {
    // Leaving: draw as far as the edge.
    if (from.pos === to.pos) return null;
    return { from: { pos: from.pos, value: from.value }, to: crossing(from, to, nearestEdge(to.pos)), entered: false };
  }
  if (!fromInside && toInside) {
    // Coming back in: draw from the edge.
    return { from: crossing(from, to, nearestEdge(from.pos)), to: { pos: to.pos, value: to.value }, entered: true };
  }
  // Both outside. Only a move from one side to the other passes over the bars.
  if (nearestEdge(from.pos) === nearestEdge(to.pos)) return null;
  return {
    from: crossing(from, to, nearestEdge(from.pos)),
    to: crossing(from, to, nearestEdge(to.pos)),
    entered: true,
  };
}

/**
 * One touch point of a stroke: returns the samples after it and what the stroke remembers.
 * Call it for the first point with `startStroke()`, then for every further point with
 * the state it returned.
 */
export function strokeStep(
  samples: Samples,
  state: StrokeState,
  point: RawPoint,
  erasing: boolean,
): { samples: Samples; state: StrokeState } {
  'worklet';
  // Rule 2: after arrival nothing more is drawn.
  if (state.arrived) {
    return { samples, state: { last: point, arrived: true, drew: state.drew } };
  }
  // Rule 1: only the part of the move that lies on the bars is drawn.
  const move = clipMove(state.last, point);
  if (move === null) {
    return { samples, state: { last: point, arrived: false, drew: state.drew } };
  }
  let next = samples;
  if (erasing) {
    next = eraseStroke(next, move.from, move.to);
  } else {
    // The pen writes the sample under each new point. A move that comes in from
    // outside starts at the edge, so the sample at the edge is written first.
    if (move.entered && move.from !== null) next = penStroke(next, null, move.from);
    next = penStroke(next, move.from, move.to);
  }
  // Rule 2: the pen came from the left and has reached the last sample.
  const lastSample = SAMPLES - 1;
  const arrived = !erasing && state.last !== null && state.last.pos < lastSample && point.pos >= lastSample;
  return { samples: next, state: { last: point, arrived, drew: true } };
}

/**
 * End of a pen stroke: if the curve does not reach bar 1 or bar 16, its first or
 * last value is extended flat to that edge. Holes in the middle are left alone.
 */
export function finishStroke(samples: Samples): Samples {
  'worklet';
  let first = -1;
  let last = -1;
  for (let i = 0; i < samples.length; i++) {
    if (samples[i] !== null) {
      if (first === -1) first = i;
      last = i;
    }
  }
  if (first === -1) return samples.slice();
  const next = samples.slice();
  for (let i = 0; i < first; i++) next[i] = samples[first];
  for (let i = last + 1; i < next.length; i++) next[i] = samples[last];
  return next;
}

/** True when at least one sample is drawn. */
export function hasInk(samples: Samples): boolean {
  'worklet';
  for (let i = 0; i < samples.length; i++) {
    if (samples[i] !== null) return true;
  }
  return false;
}

/**
 * The curve as one value per bar: C[b] is the mean of the four samples of bar b, rounded.
 * A bar with any empty sample has no value (null).
 * The result has 16 entries; entry 0 is bar 1.
 */
export function barValues(samples: Samples): BarValues {
  'worklet';
  const values: BarValues = [];
  for (let bar = 0; bar < BARS; bar++) {
    let sum = 0;
    let complete = true;
    for (let k = 0; k < SAMPLES_PER_BAR; k++) {
      const sample = samples[bar * SAMPLES_PER_BAR + k];
      if (sample === null || sample === undefined) {
        complete = false;
      } else {
        sum += sample;
      }
    }
    values.push(complete ? Math.round(sum / SAMPLES_PER_BAR) : null);
  }
  return values;
}

/** The curve is complete when all 16 bars have a value. Only then can it be compared. */
export function isComplete(samples: Samples): boolean {
  'worklet';
  if (samples.length !== SAMPLES) return false;
  for (let i = 0; i < samples.length; i++) {
    if (samples[i] === null) return false;
  }
  return true;
}

/** The 16 bar values of a complete curve as plain numbers. Throws if the curve has holes. */
export function completeBarValues(samples: Samples): number[] {
  const values = barValues(samples);
  return values.map((value, index) => {
    if (value === null) throw new Error(`The curve has no value in bar ${index + 1}`);
    return value;
  });
}

/**
 * Builds the 64 samples of a curve from 16 bar values, by straight lines between bar centres.
 * Used by tests and by the bench to load a known curve. The app's own curves come from the finger.
 */
export function samplesFromBars(bars: number[]): Samples {
  const line: number[] = [];
  for (let i = 0; i < SAMPLES; i++) {
    // Position of this sample in "bar units", where bar 1 is centred on 0.
    const barPosition = (i + 0.5) / SAMPLES_PER_BAR - 0.5;
    const left = clamp(Math.floor(barPosition), 0, BARS - 1);
    const right = clamp(left + 1, 0, BARS - 1);
    const t = clamp(barPosition - left, 0, 1);
    line.push(bars[left] + t * (bars[right] - bars[left]));
  }
  // Next to a sharp peak the four samples of a bar no longer average to the bar's value.
  // Each bar is moved up or down as a whole so that its mean is exactly the value asked for.
  const samples: Samples = [];
  for (let bar = 0; bar < BARS; bar++) {
    const four = line.slice(bar * SAMPLES_PER_BAR, (bar + 1) * SAMPLES_PER_BAR);
    const mean = four.reduce((sum, value) => sum + value, 0) / SAMPLES_PER_BAR;
    for (const value of four) samples.push(clamp(value + bars[bar] - mean, 0, 100));
  }
  return samples;
}

// ---------------------------------------------------------------------------
// Undo (specification, section 9.2: "Keep at least 10 steps")
// ---------------------------------------------------------------------------

export interface CurveState {
  samples: Samples;
  /** Earlier sample arrays, oldest first. */
  undo: Samples[];
}

export function emptyCurve(): CurveState {
  return { samples: emptySamples(), undo: [] };
}

/** Stores `next` as the curve and remembers the old samples for Undo. */
export function commitCurve(state: CurveState, next: Samples, maxSteps: number): CurveState {
  const undo = [...state.undo, state.samples];
  while (undo.length > maxSteps) undo.shift();
  return { samples: next, undo };
}

/** Restores the samples from before the last stroke, erase or clear. */
export function undoCurve(state: CurveState): CurveState {
  if (state.undo.length === 0) return state;
  const undo = state.undo.slice(0, -1);
  return { samples: state.undo[state.undo.length - 1], undo };
}
