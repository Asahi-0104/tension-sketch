// Tests of gaps, zones, lift, score and moves (specification, sections 9.3 to 9.6 and 9.8),
// using the prototype's example data from Appendix C as the fixture.

import { prototypeCurves, prototypeExampleTrack as track } from '@/data/fixtures/prototypeExample';

import { compareResult, findZones, gaps, primaryZone, zoneAtBar, zoneIncludesLastBar } from '../gaps';
import { liftedTotals, releaseProgress, toAdd, zoneCentreBar } from '../lift';
import { allMoveCombinations, buildState, movesStillNeeded, recordingForMoves } from '../moves';
import { layerSeries, scoreAt, toScore, trackTotals } from '../score';
import { ALL_MOVES, NO_MOVES, type MovesOn, type Zone } from '../types';

const totals = trackTotals(track, NO_MOVES);
const peakCurve = [...prototypeCurves.peakBeforeDrop];

describe('track totals and score', () => {
  test('the totals are the four layers added together', () => {
    expect(totals).toEqual([49, 54, 52, 58, 56, 62, 62, 67, 64, 71, 71, 76, 70, 73, 73, 77]);
  });

  test('the score is a whole number from 0 to 100', () => {
    expect(toScore(76.6)).toBe(77);
    expect(toScore(-3)).toBe(0);
    expect(toScore(140)).toBe(100);
    expect(scoreAt(track, NO_MOVES, 16)).toBe(77);
    expect(scoreAt(track, NO_MOVES, 8)).toBe(67);
  });

  test('without the sweep the FX layer is 0 everywhere', () => {
    const fx = layerSeries(track, NO_MOVES).find((layer) => layer.id === 'fx');
    expect(fx?.values.every((value) => value === 0)).toBe(true);
  });
});

describe('gaps and zones', () => {
  test("the prototype's example gives one zone, bars 13 to 16, score 77, curve 95, 18 to add", () => {
    const zones = findZones(peakCurve, totals);
    expect(zones).toEqual([{ start: 13, end: 16 }]);
    expect(scoreAt(track, NO_MOVES, 16)).toBe(77);
    expect(peakCurve[15]).toBe(95);
    expect(toAdd(totals, peakCurve, zones[0], 1)).toBe(18);
    expect(compareResult(peakCurve, totals)).toBe('gap');
    expect(zoneIncludesLastBar(zones[0])).toBe(true);
  });

  test('a curve with an early peak gives a zone in the middle and no zone at the end', () => {
    const curve = [...prototypeCurves.earlyPeak];
    const zones = findZones(curve, totals);
    expect(zones).toEqual([{ start: 5, end: 8 }]);
    expect(zoneIncludesLastBar(zones[0])).toBe(false);
    expect(curve[7]).toBe(86);
  });

  test('a low curve gives "track above the curve"', () => {
    expect(compareResult([...prototypeCurves.gentleRise], totals)).toBe('above');
    expect(findZones([...prototypeCurves.gentleRise], totals)).toEqual([]);
  });

  test('a curve close to the track gives "already matches"', () => {
    expect(compareResult([...prototypeCurves.levelsOff], totals)).toBe('matches');
  });

  test('a curve exactly on the track counts as "above" (nothing is missing)', () => {
    expect(compareResult([...totals], totals)).toBe('above');
  });

  test('several gaps: all are found, the largest is primary, the later one wins a tie', () => {
    const curve = totals.map((total) => total); // start on the track
    for (const bar of [2, 3]) curve[bar - 1] += 10; // area 20
    for (const bar of [9, 10, 11]) curve[bar - 1] += 10; // area 30
    const zones = findZones(curve, totals);
    expect(zones).toEqual([
      { start: 2, end: 3 },
      { start: 9, end: 11 },
    ]);
    expect(primaryZone(zones, curve, totals)).toEqual({ start: 9, end: 11 });
    expect(zoneAtBar(zones, 3)).toEqual({ start: 2, end: 3 });
    expect(zoneAtBar(zones, 6)).toBeNull();

    // Two zones of the same area: the later one is primary.
    const tie = totals.map((total) => total);
    tie[1] += 12;
    tie[13] += 12;
    const tieZones = findZones(tie, totals);
    expect(primaryZone(tieZones, tie, totals)).toEqual({ start: 14, end: 14 });
  });

  test('a zone can be one bar, a run that ends at bar 16, or all 16 bars', () => {
    const oneBar = totals.map((total, index) => (index === 8 ? total + 20 : total));
    expect(findZones(oneBar, totals)).toEqual([{ start: 9, end: 9 }]);

    const lastSix = totals.map((total, index) => (index >= 10 ? total + 15 : total));
    expect(findZones(lastSix, totals)).toEqual([{ start: 11, end: 16 }]);

    const everywhere = totals.map((total) => total + 15);
    expect(findZones(everywhere, totals)).toEqual([{ start: 1, end: 16 }]);
  });

  test('a gap of exactly TOL points is not short; one point more is', () => {
    const onTheEdge = totals.map((total) => total + 6);
    expect(findZones(onTheEdge, totals)).toEqual([]);
    const over = totals.map((total, index) => (index === 4 ? total + 7 : total + 6));
    expect(findZones(over, totals)).toEqual([{ start: 5, end: 5 }]);
  });

  test('gaps are curve minus track, bar by bar', () => {
    expect(gaps(peakCurve, totals).slice(12)).toEqual([13, 14, 18, 18]);
  });
});

describe('lift', () => {
  const zonesToTry: Zone[] = [
    { start: 13, end: 16 },
    { start: 5, end: 8 },
    { start: 9, end: 9 },
    { start: 1, end: 16 },
  ];
  // A curve that is 20 above the track everywhere, so every zone has something to lift.
  const highCurve = totals.map((total) => total + 20);

  test.each(zonesToTry)('lift at 0, 0.5 and 1 changes only bars $start to $end', (zone) => {
    for (const progress of [0, 0.5, 1]) {
      const lifted = liftedTotals(totals, highCurve, zone, progress);
      lifted.forEach((value, index) => {
        const bar = index + 1;
        if (bar >= zone.start && bar <= zone.end) {
          expect(value).toBeCloseTo(totals[index] + progress * 20, 5);
        } else {
          expect(value).toBe(totals[index]);
        }
      });
      expect(toAdd(totals, highCurve, zone, progress)).toBe(Math.round(progress * 20));
    }
  });

  test('progress is kept between 0 and 1, so the handle cannot leave the chart', () => {
    const zone = { start: 13, end: 16 };
    expect(liftedTotals(totals, peakCurve, zone, 2)).toEqual(liftedTotals(totals, peakCurve, zone, 1));
    expect(liftedTotals(totals, peakCurve, zone, -1)).toEqual(totals);
    expect(liftedTotals(totals, peakCurve, zone, 1).slice(12)).toEqual([83, 87, 91, 95]);
  });

  test('inside a zone a bar is never pushed below the track', () => {
    const curve = totals.map((total, index) => (index === 4 ? total - 5 : total + 10));
    const lifted = liftedTotals(totals, curve, { start: 1, end: 16 }, 1);
    expect(lifted[4]).toBe(totals[4]);
  });

  test('on release the handle snaps to the curve at 90% and stays put below that', () => {
    expect(releaseProgress(0.9)).toBe(1);
    expect(releaseProgress(0.95)).toBe(1);
    expect(releaseProgress(0.89)).toBe(0.89);
    expect(releaseProgress(0.3)).toBe(0.3);
    // The snap point can be given. Without it the constant SNAP is used.
    expect(releaseProgress(0.5, 0.4)).toBe(1);
    expect(releaseProgress(0.3, 0.4)).toBe(0.3);
  });

  test('the handle sits at the horizontal centre of the zone', () => {
    expect(zoneCentreBar({ start: 13, end: 16 })).toBe(14.5);
    expect(zoneCentreBar({ start: 9, end: 9 })).toBe(9);
  });
});

describe('moves', () => {
  // Appendix C: the scores in bar 16 for each combination of chord, bass and sweep.
  const expected: [MovesOn, number, string][] = [
    [{ chord: false, bass: false, sweep: false }, 77, 'last4_before'],
    [{ chord: true, bass: false, sweep: false }, 83, 'last4_c'],
    [{ chord: false, bass: true, sweep: false }, 82, 'last4_b'],
    [{ chord: false, bass: false, sweep: true }, 84, 'last4_s'],
    [{ chord: true, bass: true, sweep: false }, 88, 'last4_cb'],
    [{ chord: true, bass: false, sweep: true }, 90, 'last4_cs'],
    [{ chord: false, bass: true, sweep: true }, 89, 'last4_bs'],
    [{ chord: true, bass: true, sweep: true }, 95, 'last4_cbs'],
  ];

  test.each(expected)('moves %j give a score of %i and play %s', (movesOn, score, recording) => {
    expect(scoreAt(track, movesOn, 16)).toBe(score);
    expect(recordingForMoves(movesOn)).toBe(recording);
  });

  test('there are exactly eight combinations', () => {
    expect(allMoveCombinations()).toHaveLength(8);
  });

  test('the chord move changes only bar 16, the bass and the sweep only bars 13 to 16', () => {
    const before = trackTotals(track, NO_MOVES);
    const chord = trackTotals(track, { ...NO_MOVES, chord: true });
    const bass = trackTotals(track, { ...NO_MOVES, bass: true });
    const sweep = trackTotals(track, { ...NO_MOVES, sweep: true });
    for (let bar = 1; bar <= 16; bar++) {
      const index = bar - 1;
      expect(chord[index] !== before[index]).toBe(bar === 16);
      expect(bass[index] !== before[index]).toBe(bar >= 13);
      expect(sweep[index] !== before[index]).toBe(bar >= 13);
    }
  });

  test('the Build panel: no move on', () => {
    const state = buildState(track, NO_MOVES, 95);
    expect(state).toMatchObject({
      before: 77,
      now: 77,
      target: 95,
      headline: 'No lift yet',
      supporting: 'Turn on a move to raise the last 4 bars.',
      statusText: 'No change yet. Your curve is 95',
      matches: false,
    });
  });

  test('the Build panel: all three on is a full lift that matches the curve', () => {
    const state = buildState(track, ALL_MOVES, 95);
    expect(state).toMatchObject({
      before: 77,
      now: 95,
      headline: 'Full lift',
      supporting: 'Your last 4 bars now climb into the drop.',
      statusText: 'Matches your curve',
      matches: true,
    });
  });

  test('the Build panel: within MATCH_TOL of the curve also matches', () => {
    expect(buildState(track, ALL_MOVES, 97).matches).toBe(true);
    expect(buildState(track, ALL_MOVES, 98).matches).toBe(false);
  });

  test('the Build panel: two moves on, one more reaches the curve', () => {
    const state = buildState(track, { chord: true, bass: false, sweep: true }, 95);
    expect(state).toMatchObject({
      now: 90,
      headline: 'Almost there',
      supporting: 'One more move reaches your curve.',
      statusText: 'Your curve is 95',
      matches: false,
    });
  });

  test('the Build panel: one move on, two more reach the curve', () => {
    const state = buildState(track, { chord: true, bass: false, sweep: false }, 95);
    expect(state).toMatchObject({
      now: 83,
      headline: 'A small lift',
      supporting: 'Two more moves reach your curve.',
      statusText: 'Your curve is 95',
    });
  });

  test('"one more" means the smallest number of switched-off moves that reaches the curve', () => {
    // Target 86: the chord alone gives 83, and any one extra move reaches 84 (86 - MATCH_TOL).
    expect(movesStillNeeded(track, { chord: true, bass: false, sweep: false }, 86)).toBe(1);
    expect(movesStillNeeded(track, NO_MOVES, 95)).toBe(3);
    expect(movesStillNeeded(track, ALL_MOVES, 95)).toBe(0);
    expect(movesStillNeeded(track, NO_MOVES, 100)).toBeNull();
  });

  test('a curve higher than all three moves reach (section 19, default 7)', () => {
    const allOn = buildState(track, ALL_MOVES, 100);
    expect(allOn).toMatchObject({
      now: 95,
      headline: 'Almost there',
      supporting: 'All three moves are on. Your curve is 5 points higher.',
      statusText: 'Your curve is 100',
      matches: false,
    });
    const twoOn = buildState(track, { chord: true, bass: true, sweep: false }, 100);
    expect(twoOn.headline).toBe('Almost there');
    expect(twoOn.supporting).toBe('Turn on another move to get closer to your curve.');
    const oneOn = buildState(track, { chord: false, bass: true, sweep: false }, 100);
    expect(oneOn.headline).toBe('A small lift');
    expect(oneOn.supporting).toBe('Turn on another move to get closer to your curve.');
    const noneOn = buildState(track, NO_MOVES, 100);
    expect(noneOn.headline).toBe('No lift yet');
  });
});
