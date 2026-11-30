// The shapes of the charts as SVG path strings: layer bands, the user's curve,
// the area under a line. They are built the way the Figma charts are drawn:
// one point at the centre of each bar, a smooth curve through those points,
// and a flat run from the left edge to the first bar centre and from the last
// bar centre to the drop line.
//
// Pure functions. Those marked 'worklet' also run while a finger moves.

import { RELEASE_LEVEL, SAMPLES } from './constants';
import {
  barCentreX,
  sampleCentreX,
  smoothLine,
  smoothSegments,
  valueToY,
  type ChartGeometry,
  type XY,
} from './geometry';
import type { Samples } from './types';

function r2(value: number): number {
  'worklet';
  return Math.round(value * 100) / 100;
}

/** One point per bar of the chart, at the bar centre. `values` has 16 entries; entry 0 is bar 1. */
export function barPoints(values: number[], g: ChartGeometry): XY[] {
  'worklet';
  const points: XY[] = [];
  for (let bar = g.firstBar; bar <= g.lastBar; bar++) {
    points.push({ x: barCentreX(g, bar), y: valueToY(g, values[bar - 1]) });
  }
  return points;
}

/** An edge from the left side of the chart to the drop line: flat, smooth through the bar centres, flat. */
function edgeLeftToRight(points: XY[], g: ChartGeometry): string {
  'worklet';
  const first = points[0];
  return `M0 ${r2(first.y)}H${r2(first.x)}${smoothSegments(points)}H${r2(g.dropX)}`;
}

/** The same edge walked back from the drop line to the left side, continuing an open path. */
function edgeRightToLeft(points: XY[], g: ChartGeometry): string {
  'worklet';
  const back = points.slice().reverse();
  return `V${r2(back[0].y)}H${r2(back[0].x)}${smoothSegments(back)}H0`;
}

/** A filled band between two series of values (top and bottom), from the left edge to the drop line. */
export function bandPath(top: number[], bottom: number[], g: ChartGeometry): string {
  'worklet';
  return `${edgeLeftToRight(barPoints(top, g), g)}${edgeRightToLeft(barPoints(bottom, g), g)}Z`;
}

/** The area under a series of values, down to the baseline. */
export function areaUnder(values: number[], g: ChartGeometry): string {
  'worklet';
  return `${edgeLeftToRight(barPoints(values, g), g)}V${r2(g.baselineY)}H0Z`;
}

/** An open smooth line along a series of values, from the first bar centre to the drop line. */
export function topLine(values: number[], g: ChartGeometry): string {
  'worklet';
  const points = barPoints(values, g);
  return `${smoothLine(points)}H${r2(g.dropX)}`;
}

// NOTE for this file and every file with 'worklet' functions: a function must be
// defined ABOVE the functions that call it. The animation library rewrites worklet
// functions into constants, and a constant cannot be used before its line.

/** One point per bar from `fromBar` to the last bar of the chart. `fromBar` may lie left of the chart. */
function pointsFrom(values: number[], g: ChartGeometry, fromBar: number): XY[] {
  'worklet';
  const points: XY[] = [];
  for (let bar = Math.max(1, fromBar); bar <= g.lastBar; bar++) {
    points.push({ x: barCentreX(g, bar), y: valueToY(g, values[bar - 1]) });
  }
  return points;
}

/**
 * A line through the bar centres from `fromBar`, flat to the drop line, down to the
 * release level and on to the right edge. The Build chart draws its Before and After
 * lines and the curve this way, starting one bar left of the chart so they enter from the edge.
 */
export function tailedLinePath(values: number[], g: ChartGeometry, fromBar: number): string {
  'worklet';
  const points = pointsFrom(values, g, fromBar);
  return `${smoothLine(points)}H${r2(g.dropX)}V${r2(valueToY(g, RELEASE_LEVEL))}H${r2(g.width)}`;
}

/**
 * The user's curve on a chart: smooth through the bar centres, flat to the drop
 * line, straight down to the release level, then flat to the right edge (the tail).
 */
export function userCurvePath(curve: number[], g: ChartGeometry): string {
  'worklet';
  return tailedLinePath(curve, g, g.firstBar);
}

/** The closed area between two lines drawn with `tailedLinePath`, up to the drop line. */
export function areaBetweenLines(top: number[], bottom: number[], g: ChartGeometry, fromBar: number): string {
  'worklet';
  const topPoints = pointsFrom(top, g, fromBar);
  const back = pointsFrom(bottom, g, fromBar).reverse();
  return (
    `${smoothLine(topPoints)}H${r2(g.dropX)}V${r2(back[0].y)}H${r2(back[0].x)}` + `${smoothSegments(back)}Z`
  );
}

/**
 * The curve on the Sketch canvas, drawn through the 64 samples so that it follows
 * the finger. Where samples are missing (the eraser) the line is broken.
 * The tail after the drop is drawn once the curve reaches the end of bar 16.
 */
export function sketchCurvePath(samples: Samples, g: ChartGeometry): string {
  'worklet';
  let d = '';
  let run: XY[] = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const value = i < SAMPLES ? samples[i] : null;
    if (value !== null && value !== undefined) {
      run.push({ x: sampleCentreX(g, i), y: valueToY(g, value) });
      continue;
    }
    if (run.length === 1) {
      // A single sample: a tiny line, which the round line ends turn into a dot.
      d += `M${r2(run[0].x)} ${r2(run[0].y)}h0.01`;
    } else if (run.length > 1) {
      d += smoothLine(run);
    }
    run = [];
  }
  const last = samples[SAMPLES - 1];
  if (last !== null && last !== undefined) {
    d += `H${r2(g.dropX)}V${r2(valueToY(g, RELEASE_LEVEL))}H${r2(g.width)}`;
  }
  return d;
}
