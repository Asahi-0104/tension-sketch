// The audio files that ship inside the app (requirement 6): for each of the four
// tracks, the full loop and eight versions of the last four bars.
// The files are made by tools/audio/render_all.py. Nothing here is recorded or downloaded.
//
// React Native needs every bundled file named in a require() call that it can read
// when the app is built, which is why the list is written out in full.

export const RECORDINGS = [
  'full',
  'last4_before',
  'last4_c',
  'last4_b',
  'last4_s',
  'last4_cb',
  'last4_cs',
  'last4_bs',
  'last4_cbs',
] as const;

export type RecordingId = (typeof RECORDINGS)[number];

/** The eight versions of the last four bars: no move, and every combination of the three moves. */
export const LAST4_RECORDINGS: RecordingId[] = RECORDINGS.filter((recording) => recording !== 'full');

const SOURCES: Record<string, Record<RecordingId, number>> = {
  house_loop_v3: {
    full: require('../../assets/audio/house_loop_v3/full.m4a'),
    last4_before: require('../../assets/audio/house_loop_v3/last4_before.m4a'),
    last4_c: require('../../assets/audio/house_loop_v3/last4_c.m4a'),
    last4_b: require('../../assets/audio/house_loop_v3/last4_b.m4a'),
    last4_s: require('../../assets/audio/house_loop_v3/last4_s.m4a'),
    last4_cb: require('../../assets/audio/house_loop_v3/last4_cb.m4a'),
    last4_cs: require('../../assets/audio/house_loop_v3/last4_cs.m4a'),
    last4_bs: require('../../assets/audio/house_loop_v3/last4_bs.m4a'),
    last4_cbs: require('../../assets/audio/house_loop_v3/last4_cbs.m4a'),
  },
  deep_groove_02: {
    full: require('../../assets/audio/deep_groove_02/full.m4a'),
    last4_before: require('../../assets/audio/deep_groove_02/last4_before.m4a'),
    last4_c: require('../../assets/audio/deep_groove_02/last4_c.m4a'),
    last4_b: require('../../assets/audio/deep_groove_02/last4_b.m4a'),
    last4_s: require('../../assets/audio/deep_groove_02/last4_s.m4a'),
    last4_cb: require('../../assets/audio/deep_groove_02/last4_cb.m4a'),
    last4_cs: require('../../assets/audio/deep_groove_02/last4_cs.m4a'),
    last4_bs: require('../../assets/audio/deep_groove_02/last4_bs.m4a'),
    last4_cbs: require('../../assets/audio/deep_groove_02/last4_cbs.m4a'),
  },
  warehouse_idea_07: {
    full: require('../../assets/audio/warehouse_idea_07/full.m4a'),
    last4_before: require('../../assets/audio/warehouse_idea_07/last4_before.m4a'),
    last4_c: require('../../assets/audio/warehouse_idea_07/last4_c.m4a'),
    last4_b: require('../../assets/audio/warehouse_idea_07/last4_b.m4a'),
    last4_s: require('../../assets/audio/warehouse_idea_07/last4_s.m4a'),
    last4_cb: require('../../assets/audio/warehouse_idea_07/last4_cb.m4a'),
    last4_cs: require('../../assets/audio/warehouse_idea_07/last4_cs.m4a'),
    last4_bs: require('../../assets/audio/warehouse_idea_07/last4_bs.m4a'),
    last4_cbs: require('../../assets/audio/warehouse_idea_07/last4_cbs.m4a'),
  },
  piano_house_04: {
    full: require('../../assets/audio/piano_house_04/full.m4a'),
    last4_before: require('../../assets/audio/piano_house_04/last4_before.m4a'),
    last4_c: require('../../assets/audio/piano_house_04/last4_c.m4a'),
    last4_b: require('../../assets/audio/piano_house_04/last4_b.m4a'),
    last4_s: require('../../assets/audio/piano_house_04/last4_s.m4a'),
    last4_cb: require('../../assets/audio/piano_house_04/last4_cb.m4a'),
    last4_cs: require('../../assets/audio/piano_house_04/last4_cs.m4a'),
    last4_bs: require('../../assets/audio/piano_house_04/last4_bs.m4a'),
    last4_cbs: require('../../assets/audio/piano_house_04/last4_cbs.m4a'),
  },
};

/** The bundled file of one recording of one track. */
export function getAudioSource(trackId: string, recording: string): number {
  const track = SOURCES[trackId];
  const source = track ? track[recording as RecordingId] : undefined;
  if (source === undefined) {
    throw new Error(`No audio file for ${trackId} / ${recording}`);
  }
  return source;
}

/** Every bundled audio file, for the Dev checks screen and the bench. */
export function allAudioSources(): { trackId: string; recording: RecordingId; source: number }[] {
  const list: { trackId: string; recording: RecordingId; source: number }[] = [];
  for (const trackId of Object.keys(SOURCES)) {
    for (const recording of RECORDINGS) list.push({ trackId, recording, source: SOURCES[trackId][recording] });
  }
  return list;
}
