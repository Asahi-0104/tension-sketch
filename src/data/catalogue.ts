// The fixed list of the four built-in tracks (requirement 6).
// The JSON files are written by tools/audio/tension.py. Nobody edits them by hand.

import { BARS } from '@/engine/constants';
import type { TrackData } from '@/engine/types';

import { benchTrack } from './fixtures/benchData';
import deepGroove from './tracks/deep_groove_02.json';
import houseLoop from './tracks/house_loop_v3.json';
import pianoHouse from './tracks/piano_house_04.json';
import warehouseIdea from './tracks/warehouse_idea_07.json';

/**
 * Checks that a generated file has the shape the app expects, and gives it its type.
 * A broken data file should fail loudly at start-up, not draw a wrong chart.
 */
function asTrack(json: unknown): TrackData {
  const track = json as TrackData;
  const problem = (what: string) => new Error(`Track data "${track?.id}" is not valid: ${what}`);
  if (track.bars !== BARS) throw problem(`expected ${BARS} bars`);
  if (track.chords.length !== 4) throw problem('expected 4 chords');
  if (track.layers.map((layer) => layer.id).join(',') !== 'hihats,bass,melody,chords') {
    throw problem('expected the layers hihats, bass, melody, chords');
  }
  if (track.moves.map((move) => move.id).join(',') !== 'chord,bass,sweep') {
    throw problem('expected the moves chord, bass, sweep');
  }
  for (const series of [...track.layers.map((layer) => layer.values), ...track.moves.map((move) => move.after)]) {
    if (series.length !== BARS) throw problem(`every series needs ${BARS} values`);
    if (series.some((value) => typeof value !== 'number' || value < 0 || value > 100)) {
      throw problem('every value must be a number from 0 to 100');
    }
  }
  return track;
}

/** The four tracks, in the order of the Tracks screen. */
export const TRACKS: TrackData[] = [asTrack(houseLoop), asTrack(deepGroove), asTrack(warehouseIdea), asTrack(pianoHouse)];

export const TRACK_IDS: string[] = TRACKS.map((track) => track.id);

/** The Sketch tab opens this track before any track is chosen (section 19, default 16). */
export const FIRST_TRACK_ID = TRACKS[0].id;

/**
 * The data of one track.
 * `useFixture` is for the test bench only: it swaps house_loop_v3 for the example
 * numbers of the Figma prototype, so a chart can be compared with its Figma frame.
 */
export function getTrack(id: string, useFixture = false): TrackData {
  // `benchTrack` exists only in the web build. On the phone it is null and this line does nothing.
  if (useFixture && benchTrack !== null && id === benchTrack.id) return benchTrack;
  return TRACKS.find((track) => track.id === id) ?? TRACKS[0];
}
