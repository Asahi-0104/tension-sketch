// Requirement 6: "We will draw 3 different curves on one track and get 3 different
// results, computed on the phone from the drawing: a gap in the last 4 bars, a gap in
// bars 5 to 8, and no gap."
//
// Nobody can draw on the phone during the build, so this test draws: many rough
// versions of each of the three demo drawings (shifted, stretched, too high or too
// low, wobbly, started late, ended early), on the real data of house_loop_v3, through
// the same pen code as the sketch canvas. The expected result must come out for
// nearly all of them (specification, section 14.3).

import { TRACKS } from '@/data/catalogue';

import { analyse } from '../analysis';
import { describeCurve } from '../describe';
import { buildState } from '../moves';
import { DEMO_DRAWINGS } from '../testing/demoDrawings';
import { drawExactly, drawRoughly, seededRandom, TYPICAL_HAND, type Drawing } from '../testing/roughDrawing';
import { ALL_MOVES } from '../types';

const house = TRACKS[0];
const ATTEMPTS = 500;
/** "Nearly all": at least this share of the rough drawings must give the expected result. */
const NEARLY_ALL = 0.95;

/** Draws many rough versions and counts each outcome: "13-16", "5-8", "above", "matches", ... */
function outcomes(drawing: Drawing, seed: number): Record<string, number> {
  const random = seededRandom(seed);
  const seen: Record<string, number> = {};
  for (let i = 0; i < ATTEMPTS; i++) {
    const analysis = analyse(house, drawRoughly(drawing, TYPICAL_HAND, random));
    const key = analysis.zones.map((zone) => `${zone.start}-${zone.end}`).join(',') || String(analysis.result);
    seen[key] = (seen[key] || 0) + 1;
  }
  return seen;
}

function share(seen: Record<string, number>, ...keys: string[]): number {
  return keys.reduce((sum, key) => sum + (seen[key] || 0), 0) / ATTEMPTS;
}

describe('three curves, three results, on house_loop_v3', () => {
  test('the demo track is house_loop_v3', () => {
    expect(house.id).toBe('house_loop_v3');
  });

  test('drawn exactly, the three drawings give the three results', () => {
    const lastFour = analyse(house, drawExactly(DEMO_DRAWINGS.lastFour));
    expect(lastFour.zones).toEqual([{ start: 13, end: 16 }]);
    const earlyPeak = analyse(house, drawExactly(DEMO_DRAWINGS.earlyPeak));
    expect(earlyPeak.zones).toEqual([{ start: 5, end: 8 }]);
    const gentle = analyse(house, drawExactly(DEMO_DRAWINGS.gentle));
    expect(gentle.zones).toEqual([]);
    expect(gentle.result).toBe('above');
  });

  test('a rough steady rise that peaks right before the drop: one gap, exactly the last 4 bars', () => {
    const seen = outcomes(DEMO_DRAWINGS.lastFour, 101);
    expect(share(seen, '13-16')).toBeGreaterThanOrEqual(NEARLY_ALL);
  });

  test('a rough early peak around bar 8: one gap, exactly bars 5 to 8', () => {
    const seen = outcomes(DEMO_DRAWINGS.earlyPeak, 202);
    expect(share(seen, '5-8')).toBeGreaterThanOrEqual(NEARLY_ALL);
  });

  test('a rough gentle rise: no gap', () => {
    const seen = outcomes(DEMO_DRAWINGS.gentle, 303);
    expect(share(seen, 'above', 'matches')).toBeGreaterThanOrEqual(NEARLY_ALL);
  });

  test('the three results really are three different results', () => {
    const results = (['lastFour', 'earlyPeak', 'gentle'] as const).map((name) => {
      const analysis = analyse(house, drawExactly(DEMO_DRAWINGS[name]));
      return analysis.zones.map((zone) => `${zone.start}-${zone.end}`).join(',') || analysis.result;
    });
    expect(new Set(results).size).toBe(3);
  });

  test('the demo drawings get the labels the prototype shows for these shapes', () => {
    const label = (drawing: Drawing) => describeCurve(analyse(house, drawExactly(drawing)).curve as number[]).label;
    expect(label(DEMO_DRAWINGS.lastFour)).toBe('Peak right before the drop');
    expect(label(DEMO_DRAWINGS.earlyPeak)).toBe('First peak at bar 8');
    expect(label(DEMO_DRAWINGS.gentle)).toBe('A gentle rise');
  });

  test('on the demo path, all three moves together reach the drawn curve: "Full lift"', () => {
    const curve = analyse(house, drawExactly(DEMO_DRAWINGS.lastFour)).curve as number[];
    expect(buildState(house, ALL_MOVES, curve[15]).headline).toBe('Full lift');
  });
});
