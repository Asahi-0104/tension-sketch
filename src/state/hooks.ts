// Small hooks that screens use to read the store together with the engine.
// They keep the screens thin: a screen asks for "the current track" or
// "the analysis of the current curve" and gets it ready-made.

import { useMemo } from 'react';

import { getTrack } from '@/data/catalogue';
import { analyse, type Analysis } from '@/engine/analysis';
import type { TrackData } from '@/engine/types';

import { useSession, type Labels } from './store';

/** The data of the current track (real key, tempo, chords, layers and moves). */
export function useTrack(): TrackData {
  const trackId = useSession((state) => state.trackId);
  const useFixture = useSession((state) => state.useFixture);
  return getTrack(trackId, useFixture);
}

/** The labels of the current track, as the user may have edited them. */
export function useLabels(): Labels {
  return useSession((state) => state.labels[state.trackId]);
}

/** The drawn curve of the current track compared with the track. Recomputed only when one of them changes. */
export function useAnalysis(): Analysis {
  const track = useTrack();
  const samples = useSession((state) => state.curves[state.trackId].samples);
  return useMemo(() => analyse(track, samples), [track, samples]);
}
