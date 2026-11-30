// The tension data of one track as a plain text table, in exactly the layout that
// tools/audio/check.py prints on the computer. The Dev checks screen shows it, so
// the numbers on the phone can be compared with the script's output (requirement 6).

import { MOVE_FIRST_BAR } from './constants';
import { allMoveCombinations } from './moves';
import { trackTotals } from './score';
import { NO_MOVES, type MovesOn, type TrackData } from './types';

/** A label padded to 8 characters, then each number right-aligned in 4 characters. */
function row(label: string, values: number[]): string {
  return label.padEnd(8) + values.map((value) => String(value).padStart(4)).join('');
}

/** "---", "c--", "-b-", ... "cbs": which of chord, bass and sweep are on. */
export function moveCode(movesOn: MovesOn): string {
  return `${movesOn.chord ? 'c' : '-'}${movesOn.bass ? 'b' : '-'}${movesOn.sweep ? 's' : '-'}`;
}

/** The order check.py prints the eight combinations in. */
const CODE_ORDER = ['---', 'c--', '-b-', '--s', 'cb-', 'c-s', '-bs', 'cbs'];

export function tensionTable(track: TrackData): string[] {
  const bars = track.layers[0].values.map((_, index) => index + 1);
  const lines: string[] = [];
  lines.push(`== ${track.id}  ${track.bpm} BPM  ${track.key.tonic} ${track.key.mode}  ${track.chords.join(' ')} ==`);
  lines.push(row('bar', bars));
  for (const layer of track.layers) lines.push(row(layer.id, layer.values));
  lines.push(row('total', trackTotals(track, NO_MOVES)));
  lines.push(row('moves', bars.slice(MOVE_FIRST_BAR - 1)));
  const combinations = allMoveCombinations();
  for (const code of CODE_ORDER) {
    const movesOn = combinations.find((candidate) => moveCode(candidate) === code);
    if (movesOn) lines.push(row(code, trackTotals(track, movesOn).slice(MOVE_FIRST_BAR - 1)));
  }
  return lines;
}
