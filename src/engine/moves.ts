// Moves and the "Your new build" panel (specification, section 9.6).
//
//   before = score(16) with no moves
//   now    = score(16) with the switched-on moves
//   target = C[16], the value of the user's curve in bar 16
//
// The panel has four states from the specification, plus the default of section 19
// (number 7) for a curve that is higher than all three moves can reach.

import { LAST_BAR, MATCH_TOL } from './constants';
import { scoreAt } from './score';
import { MOVE_ORDER, NO_MOVES, type MoveId, type MovesOn, type TrackData } from './types';

export type BuildStatus =
  /** No move is switched on. */
  | 'none'
  /** The score is within MATCH_TOL of the curve, or above it. */
  | 'full'
  /** Not there yet, but switching on more moves reaches the curve. */
  | 'partial'
  /** Even all three moves do not reach the curve. */
  | 'short';

export interface BuildState {
  before: number;
  now: number;
  target: number;
  status: BuildStatus;
  headline: string;
  supporting: string;
  /** The line next to the score, for example "Your curve is 95". */
  statusText: string;
  /** True for "Matches your curve": shown in mint with a check. */
  matches: boolean;
}

export function countMovesOn(movesOn: MovesOn): number {
  return MOVE_ORDER.filter((id) => movesOn[id]).length;
}

/** All eight on/off combinations of the three moves. */
export function allMoveCombinations(): MovesOn[] {
  const combinations: MovesOn[] = [];
  for (const chord of [false, true]) {
    for (const bass of [false, true]) {
      for (const sweep of [false, true]) {
        combinations.push({ chord, bass, sweep });
      }
    }
  }
  return combinations;
}

/**
 * The smallest number of switched-off moves that brings the score in bar 16 to
 * `target - MATCH_TOL`. Returns null when even all moves together do not reach it.
 */
export function movesStillNeeded(track: TrackData, movesOn: MovesOn, target: number): number | null {
  const goal = target - MATCH_TOL;
  const off = MOVE_ORDER.filter((id) => !movesOn[id]);
  // Try adding 0 moves, then every single one, then every pair, then all three.
  for (let count = 0; count <= off.length; count++) {
    for (const extra of subsetsOfSize(off, count)) {
      const candidate: MovesOn = { ...movesOn };
      for (const id of extra) candidate[id] = true;
      if (scoreAt(track, candidate, LAST_BAR) >= goal) return count;
    }
  }
  return null;
}

function subsetsOfSize(items: MoveId[], size: number): MoveId[][] {
  if (size === 0) return [[]];
  if (items.length < size) return [];
  const [first, ...rest] = items;
  const withFirst = subsetsOfSize(rest, size - 1).map((subset) => [first, ...subset]);
  return [...withFirst, ...subsetsOfSize(rest, size)];
}

/** Everything the Build panel shows for one combination of switches. */
export function buildState(track: TrackData, movesOn: MovesOn, target: number): BuildState {
  const before = scoreAt(track, NO_MOVES, LAST_BAR);
  const now = scoreAt(track, movesOn, LAST_BAR);
  const on = countMovesOn(movesOn);
  const base = { before, now, target };

  if (on === 0) {
    return {
      ...base,
      status: 'none',
      headline: 'No lift yet',
      supporting: 'Turn on a move to raise the last 4 bars.',
      statusText: `No change yet. Your curve is ${target}`,
      matches: false,
    };
  }

  if (now >= target - MATCH_TOL) {
    return {
      ...base,
      status: 'full',
      headline: 'Full lift',
      supporting: 'Your last 4 bars now climb into the drop.',
      statusText: 'Matches your curve',
      matches: true,
    };
  }

  const needed = movesStillNeeded(track, movesOn, target);
  const statusText = `Your curve is ${target}`;

  if (needed === 1) {
    return {
      ...base,
      status: 'partial',
      headline: 'Almost there',
      supporting: 'One more move reaches your curve.',
      statusText,
      matches: false,
    };
  }
  if (needed === 2) {
    return {
      ...base,
      status: 'partial',
      headline: 'A small lift',
      supporting: 'Two more moves reach your curve.',
      statusText,
      matches: false,
    };
  }

  // The curve is higher than all three moves can reach (section 19, default 7).
  if (on === 3) {
    return {
      ...base,
      status: 'short',
      headline: 'Almost there',
      supporting: `All three moves are on. Your curve is ${pointsText(target - now)} higher.`,
      statusText,
      matches: false,
    };
  }
  return {
    ...base,
    status: 'short',
    headline: on === 2 ? 'Almost there' : 'A small lift',
    supporting: 'Turn on another move to get closer to your curve.',
    statusText,
    matches: false,
  };
}

function pointsText(points: number): string {
  return points === 1 ? '1 point' : `${points} points`;
}

/** The name of the prepared recording for a combination of moves: "last4_before", "last4_c", ... "last4_cbs". */
export function recordingForMoves(movesOn: MovesOn): string {
  const letters = `${movesOn.chord ? 'c' : ''}${movesOn.bass ? 'b' : ''}${movesOn.sweep ? 's' : ''}`;
  return letters === '' ? 'last4_before' : `last4_${letters}`;
}
