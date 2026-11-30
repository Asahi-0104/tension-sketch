// The one store of the app (specification, section 7.4).
// Everything is kept in memory only. Closing the app loses it, and that is accepted.
//
// Reset rules:
// - Changing the curve recomputes the zones, selects the primary zone, and sets the
//   lift back to 0 and the listening choice back to "nothing chosen".
// - Entering Build for the first time after a lift switches all three moves on.
// - Choosing another track keeps each track's own curve and labels for the session.

import { create } from 'zustand';

import { FIRST_TRACK_ID, getTrack, TRACKS } from '@/data/catalogue';
import { analyse } from '@/engine/analysis';
import { UNDO_STEPS } from '@/engine/constants';
import { commitCurve, emptyCurve, emptySamples, samplesFromBars, undoCurve, type CurveState } from '@/engine/curve';
import { sameZone } from '@/engine/gaps';
import { clampProgress } from '@/engine/lift';
import { keyName } from '@/engine/music';
import { ALL_MOVES, type MoveId, type MovesOn, type Samples, type Zone } from '@/engine/types';

/** What the user may edit on Track details. Editing changes these labels only. */
export interface Labels {
  key: string;
  bpm: number;
  chords: string[];
}

export const TEMPO_MIN = 60;
export const TEMPO_MAX = 200;

export interface Session {
  /** The current track. Defaults to the first track. */
  trackId: string;
  /** Starts as a copy of each track's own values. */
  labels: Record<string, Labels>;
  /** One curve per track, kept for the session. */
  curves: Record<string, CurveState>;
  /** The gap zone the Lift screen works on. */
  selectedZone: Zone | null;
  /** 0 (the track as it is) to 1 (lifted to the curve). */
  liftProgress: number;
  listenChoice: 'A' | 'B' | null;
  movesOn: MovesOn;
  /** False until Build has been entered after the last lift. */
  buildPrepared: boolean;
  /** Test bench only: draw the example numbers of the Figma prototype. */
  useFixture: boolean;
}

interface Actions {
  selectTrack: (trackId: string) => void;
  setKeyLabel: (key: string) => void;
  setTempoLabel: (bpm: number) => void;
  setChordLabel: (index: number, chord: string) => void;
  /** Stores the samples after a pen stroke or an erase, and remembers the old ones for Undo. */
  commitSamples: (samples: Samples) => void;
  undo: () => void;
  clear: () => void;
  selectZone: (zone: Zone) => void;
  setLiftProgress: (progress: number) => void;
  setListenChoice: (choice: 'A' | 'B' | null) => void;
  setMove: (move: MoveId, on: boolean) => void;
  /** Called when the Build screen opens. */
  prepareBuild: () => void;
  /** Test bench only. */
  setUseFixture: (on: boolean) => void;
  loadCurveFromBars: (bars: number[]) => void;
}

function initialLabels(): Record<string, Labels> {
  const labels: Record<string, Labels> = {};
  for (const track of TRACKS) {
    labels[track.id] = { key: keyName(track.key), bpm: track.bpm, chords: [...track.chords] };
  }
  return labels;
}

function initialCurves(): Record<string, CurveState> {
  const curves: Record<string, CurveState> = {};
  for (const track of TRACKS) curves[track.id] = emptyCurve();
  return curves;
}

/** What a new curve resets: the zone becomes the primary zone, the lift and the choices start over. */
function afterCurveChange(state: Session, trackId: string, samples: Samples) {
  const analysis = analyse(getTrack(trackId, state.useFixture), samples);
  return {
    selectedZone: analysis.primary,
    liftProgress: 0,
    listenChoice: null,
    buildPrepared: false,
  } as const;
}

export const useSession = create<Session & Actions>()((set, get) => ({
  trackId: FIRST_TRACK_ID,
  labels: initialLabels(),
  curves: initialCurves(),
  selectedZone: null,
  liftProgress: 0,
  listenChoice: null,
  movesOn: { ...ALL_MOVES },
  buildPrepared: false,
  useFixture: false,

  selectTrack: (trackId) =>
    set((state) => {
      if (trackId === state.trackId) return {};
      // Each track keeps its own curve, so the zone is worked out again for that curve.
      return { trackId, ...afterCurveChange(state, trackId, state.curves[trackId].samples) };
    }),

  setKeyLabel: (key) =>
    set((state) => ({
      labels: { ...state.labels, [state.trackId]: { ...state.labels[state.trackId], key } },
    })),

  setTempoLabel: (bpm) =>
    set((state) => {
      const clamped = Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, Math.round(bpm)));
      return { labels: { ...state.labels, [state.trackId]: { ...state.labels[state.trackId], bpm: clamped } } };
    }),

  setChordLabel: (index, chord) =>
    set((state) => {
      const chords = [...state.labels[state.trackId].chords];
      chords[index] = chord;
      return { labels: { ...state.labels, [state.trackId]: { ...state.labels[state.trackId], chords } } };
    }),

  commitSamples: (samples) =>
    set((state) => {
      const curve = commitCurve(state.curves[state.trackId], samples, UNDO_STEPS);
      return {
        curves: { ...state.curves, [state.trackId]: curve },
        ...afterCurveChange(state, state.trackId, curve.samples),
      };
    }),

  undo: () =>
    set((state) => {
      const before = state.curves[state.trackId];
      const curve = undoCurve(before);
      if (curve === before) return {};
      return {
        curves: { ...state.curves, [state.trackId]: curve },
        ...afterCurveChange(state, state.trackId, curve.samples),
      };
    }),

  clear: () => get().commitSamples(emptySamples()),

  selectZone: (zone) =>
    set((state) => {
      if (sameZone(state.selectedZone, zone)) return {};
      // Another zone is another lift: it starts from 0.
      return { selectedZone: zone, liftProgress: 0, listenChoice: null, buildPrepared: false };
    }),

  setLiftProgress: (progress) => set({ liftProgress: clampProgress(progress), buildPrepared: false }),

  setListenChoice: (choice) => set({ listenChoice: choice }),

  setMove: (move, on) => set((state) => ({ movesOn: { ...state.movesOn, [move]: on } })),

  prepareBuild: () =>
    set((state) => (state.buildPrepared ? {} : { movesOn: { ...ALL_MOVES }, buildPrepared: true })),

  setUseFixture: (on) =>
    set((state) => ({
      useFixture: on,
      ...afterCurveChange({ ...state, useFixture: on }, state.trackId, state.curves[state.trackId].samples),
    })),

  loadCurveFromBars: (bars) => get().commitSamples(samplesFromBars(bars)),
}));
