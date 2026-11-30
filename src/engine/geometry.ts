// Chart geometry (specification, Appendix D) and the smooth lines of the charts.
//
// The four charts are measured in the Figma frames at a chart width of 322 (screen
// width 390). Everything scales with the real width, so the charts keep their shape
// on every iPhone.
//
// The functions marked 'worklet' are also used while a finger moves, on the UI thread.

import { SAMPLES } from './constants';

export type ChartKind = 'sketch' | 'compare' | 'levels' | 'build';

export interface ChartGeometry {
  width: number;
  height: number;
  /** y of the value 100. */
  plotTop: number;
  /** Distance from value 100 to value 0. */
  plotHeight: number;
  /** y of the value 0. */
  baselineY: number;
  /** x of the dashed drop line. The strip to its right holds the release tail. */
  dropX: number;
  barWidth: number;
  /** First and last bar the chart shows: 1 to 16, or 9 to 16 on Build. */
  firstBar: number;
  lastBar: number;
  /** real width / 322, for sizes that are not in this table. */
  scale: number;
}

/** Width of every chart frame in Figma. */
export const CHART_DESIGN_WIDTH = 322;

// Appendix D, measured at a chart width of 322.
const DESIGN: Record<ChartKind, { height: number; firstBar: number; barWidth: number; plotHeight: number; dropX: number }> = {
  sketch: { height: 246, firstBar: 1, barWidth: 18, plotHeight: 196, dropX: 288 },
  compare: { height: 200, firstBar: 1, barWidth: 18, plotHeight: 150, dropX: 288 },
  levels: { height: 194, firstBar: 1, barWidth: 18, plotHeight: 144, dropX: 288 },
  build: { height: 170, firstBar: 9, barWidth: 34, plotHeight: 120, dropX: 272 },
};
const DESIGN_PLOT_TOP = 24;

/** The geometry of a chart drawn at the given width. */
export function chartGeometry(kind: ChartKind, width: number): ChartGeometry {
  const design = DESIGN[kind];
  const scale = width / CHART_DESIGN_WIDTH;
  const plotTop = DESIGN_PLOT_TOP * scale;
  const plotHeight = design.plotHeight * scale;
  return {
    width,
    height: design.height * scale,
    plotTop,
    plotHeight,
    baselineY: plotTop + plotHeight,
    dropX: design.dropX * scale,
    barWidth: design.barWidth * scale,
    firstBar: design.firstBar,
    lastBar: 16,
    scale,
  };
}

/** x of the centre of a bar. On Build, bar 9 is the first bar of the chart. */
export function barCentreX(g: ChartGeometry, bar: number): number {
  'worklet';
  return (bar - g.firstBar + 0.5) * g.barWidth;
}

/** x of the left edge of a bar. */
export function barStartX(g: ChartGeometry, bar: number): number {
  'worklet';
  return (bar - g.firstBar) * g.barWidth;
}

/** y of a tension value: 100 is the top of the plot, 0 is the baseline. */
export function valueToY(g: ChartGeometry, value: number): number {
  'worklet';
  return g.plotTop + g.plotHeight * (1 - value / 100);
}

/** The tension value at a y position, kept between 0 and 100. */
export function yToValue(g: ChartGeometry, y: number): number {
  'worklet';
  const value = 100 * (1 - (y - g.plotTop) / g.plotHeight);
  return value < 0 ? 0 : value > 100 ? 100 : value;
}

/** A position along the loop (0 to 64 samples) for an x. x is clamped to 0..dropX. */
export function xToSamplePos(g: ChartGeometry, x: number): number {
  'worklet';
  const clamped = x < 0 ? 0 : x > g.dropX ? g.dropX : x;
  return (clamped / g.dropX) * SAMPLES;
}

/**
 * The same for a touch point, but not clamped: below 0 is left of bar 1, above 64 is
 * the strip right of the drop line. The stroke rules in `curve.ts` need to know that.
 */
export function xToRawSamplePos(g: ChartGeometry, x: number): number {
  'worklet';
  return (x / g.dropX) * SAMPLES;
}

/** x of the centre of a curve sample (0 to 63). */
export function sampleCentreX(g: ChartGeometry, index: number): number {
  'worklet';
  return ((index + 0.5) / SAMPLES) * g.dropX;
}

/** The bar an x position falls in, or null outside the bars. Used when the chart is tapped. */
export function xToBar(g: ChartGeometry, x: number): number | null {
  'worklet';
  if (x < 0 || x >= g.dropX) return null;
  const bar = g.firstBar + Math.floor(x / g.barWidth);
  return bar > g.lastBar ? g.lastBar : bar;
}

// ---------------------------------------------------------------------------
// Smooth lines
// ---------------------------------------------------------------------------

export interface XY {
  x: number;
  y: number;
}

function round2(value: number): number {
  'worklet';
  return Math.round(value * 100) / 100;
}

/**
 * The path commands of a smooth curve through the points, starting from the first
 * point WITHOUT a leading "M". The curve is a uniform Catmull-Rom spline written
 * as cubic Bezier segments, which is how the curves in the Figma file are drawn:
 * the handles of each point are one sixth of the distance between its two neighbours.
 */
export function smoothSegments(points: XY[]): string {
  'worklet';
  let d = '';
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? 0 : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 >= points.length ? points.length - 1 : i + 2];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += `C${round2(c1x)} ${round2(c1y)} ${round2(c2x)} ${round2(c2y)} ${round2(p2.x)} ${round2(p2.y)}`;
  }
  return d;
}

/** A smooth open line through the points: "M x y C ...". */
export function smoothLine(points: XY[]): string {
  'worklet';
  if (points.length === 0) return '';
  return `M${round2(points[0].x)} ${round2(points[0].y)}${smoothSegments(points)}`;
}

/**
 * A closed area between two smooth edges that share their x positions:
 * along the top edge from left to right, then back along the bottom edge.
 */
export function smoothArea(top: XY[], bottom: XY[]): string {
  'worklet';
  if (top.length === 0 || bottom.length === 0) return '';
  const back = bottom.slice().reverse();
  return (
    `M${round2(top[0].x)} ${round2(top[0].y)}${smoothSegments(top)}` +
    `L${round2(back[0].x)} ${round2(back[0].y)}${smoothSegments(back)}Z`
  );
}
