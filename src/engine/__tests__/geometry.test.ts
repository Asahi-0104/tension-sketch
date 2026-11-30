// Tests of the chart geometry (specification, Appendix D).

import {
  barCentreX,
  barStartX,
  chartGeometry,
  sampleCentreX,
  smoothArea,
  smoothLine,
  valueToY,
  xToBar,
  xToSamplePos,
  yToValue,
} from '../geometry';

describe('chart geometry at the Figma width of 322', () => {
  test('the four charts have the sizes of Appendix D', () => {
    expect(chartGeometry('sketch', 322)).toMatchObject({ height: 246, barWidth: 18, plotTop: 24, plotHeight: 196, baselineY: 220, dropX: 288, firstBar: 1 });
    expect(chartGeometry('compare', 322)).toMatchObject({ height: 200, barWidth: 18, plotTop: 24, plotHeight: 150, baselineY: 174, dropX: 288, firstBar: 1 });
    expect(chartGeometry('levels', 322)).toMatchObject({ height: 194, barWidth: 18, plotTop: 24, plotHeight: 144, baselineY: 168, dropX: 288, firstBar: 1 });
    expect(chartGeometry('build', 322)).toMatchObject({ height: 170, barWidth: 34, plotTop: 24, plotHeight: 120, baselineY: 144, dropX: 272, firstBar: 9 });
  });

  test('bar centres: (b - 0.5) * 18, and (b - 8.5) * 34 on Build', () => {
    const compare = chartGeometry('compare', 322);
    expect(barCentreX(compare, 1)).toBe(9);
    expect(barCentreX(compare, 16)).toBe(279);
    expect(barStartX(compare, 13)).toBe(216);
    const build = chartGeometry('build', 322);
    expect(barCentreX(build, 9)).toBe(17);
    expect(barCentreX(build, 16)).toBe(255);
  });

  test('value to height and back', () => {
    const sketch = chartGeometry('sketch', 322);
    expect(valueToY(sketch, 100)).toBe(24);
    expect(valueToY(sketch, 0)).toBe(220);
    expect(valueToY(sketch, 95)).toBeCloseTo(33.8, 5);
    expect(yToValue(sketch, 122)).toBe(50);
    expect(yToValue(sketch, -40)).toBe(100);
    expect(yToValue(sketch, 999)).toBe(0);
  });

  test('x positions map onto the 64 curve samples and the 16 bars', () => {
    const sketch = chartGeometry('sketch', 322);
    expect(xToSamplePos(sketch, 0)).toBe(0);
    expect(xToSamplePos(sketch, 288)).toBe(64);
    expect(xToSamplePos(sketch, 400)).toBe(64);
    expect(xToSamplePos(sketch, -10)).toBe(0);
    expect(sampleCentreX(sketch, 0)).toBeCloseTo(2.25, 5);
    expect(xToBar(sketch, 0)).toBe(1);
    expect(xToBar(sketch, 287)).toBe(16);
    expect(xToBar(sketch, 300)).toBeNull();
    const build = chartGeometry('build', 322);
    expect(xToBar(build, 10)).toBe(9);
  });

  test('everything scales with the width', () => {
    const wide = chartGeometry('compare', 362); // a 430 point wide iPhone
    expect(wide.scale).toBeCloseTo(362 / 322, 6);
    expect(wide.dropX / wide.width).toBeCloseTo(288 / 322, 6);
    expect(wide.barWidth * 16).toBeCloseTo(wide.dropX, 6);
    expect(wide.height / wide.width).toBeCloseTo(200 / 322, 6);
  });
});

describe('smooth lines', () => {
  test('a smooth line starts at the first point and ends at the last', () => {
    const d = smoothLine([
      { x: 0, y: 10 },
      { x: 10, y: 20 },
      { x: 20, y: 5 },
    ]);
    expect(d.startsWith('M0 10C')).toBe(true);
    expect(d.endsWith(' 20 5')).toBe(true);
    // One cubic segment between each pair of points.
    expect(d.split('C')).toHaveLength(3);
  });

  test('points on a straight line give a straight curve (handles lie on the line)', () => {
    const d = smoothLine([
      { x: 0, y: 0 },
      { x: 6, y: 6 },
      { x: 12, y: 12 },
    ]);
    expect(d).toBe('M0 0C1 1 4 4 6 6C8 8 11 11 12 12');
  });

  test('an area is closed and runs back along its bottom edge', () => {
    const top = [
      { x: 0, y: 10 },
      { x: 10, y: 8 },
    ];
    const bottom = [
      { x: 0, y: 20 },
      { x: 10, y: 20 },
    ];
    const d = smoothArea(top, bottom);
    expect(d.startsWith('M0 10')).toBe(true);
    expect(d).toContain('L10 20');
    expect(d.endsWith('Z')).toBe(true);
    expect(smoothArea([], bottom)).toBe('');
  });
});
