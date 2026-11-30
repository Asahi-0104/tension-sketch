// TEST BENCH ONLY (specification, section 16.3). Not used on the iPhone.
//
// The browser bench needs to put the app into exact states, for example "the curve
// of Figma frame 17 on the prototype's example data", to compare a screenshot with
// a Figma frame. On the web build only, this file exposes a few store actions on
// `window.__bench` for the Playwright scripts.

import { createAudioPlayer } from 'expo-audio';
import { router } from 'expo-router';
import { Platform } from 'react-native';

import { audio } from '@/audio';
import { allAudioSources } from '@/audio/assets';
import { TRACKS } from '@/data/catalogue';
import { benchCurves } from '@/data/fixtures/benchData';
import { barValues } from '@/engine/curve';

import { useSession } from './store';

export function installBenchHook(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  const hook = {
    /** Draw the example numbers of the Figma prototype instead of the generated data. */
    useFixture: (on: boolean) => useSession.getState().setUseFixture(on),
    selectTrack: (trackId: string) => useSession.getState().selectTrack(trackId),
    /** Load a curve from 16 bar values. */
    loadCurve: (bars: number[]) => useSession.getState().loadCurveFromBars(bars),
    /** Load one of the four curves the prototype shows. */
    loadPrototypeCurve: (name: string) => {
      const bars = benchCurves ? benchCurves[name] : undefined;
      if (bars) useSession.getState().loadCurveFromBars([...bars]);
    },
    setLiftProgress: (progress: number) => useSession.getState().setLiftProgress(progress),
    /** Move inside the app without reloading the page (a reload would empty the store). */
    go: (path: string) => router.push(path as never),
    replace: (path: string) => router.replace(path as never),
    /** What the store holds, for assertions. */
    state: () => {
      const state = useSession.getState();
      return {
        trackId: state.trackId,
        labels: state.labels[state.trackId],
        bars: barValues(state.curves[state.trackId].samples),
        selectedZone: state.selectedZone,
        liftProgress: state.liftProgress,
        listenChoice: state.listenChoice,
        movesOn: state.movesOn,
      };
    },
    audio: () => ({ ...audio.getSnapshot(), timings: audio.getTimings() }),
    audioFiles: () => allAudioSources().map((entry) => `${entry.trackId}/${entry.recording}`),
    /**
     * Loads every bundled audio file into a player of its own and reports whether it
     * loaded and how long it is. Proves that every audio file is in the build and can be decoded.
     */
    loadAllAudio: async () => {
      const report: { file: string; loaded: boolean; duration: number }[] = [];
      for (const entry of allAudioSources()) {
        const player = createAudioPlayer(entry.source);
        const deadline = Date.now() + 8000;
        while (!player.isLoaded && Date.now() < deadline) {
          await new Promise((resolve) => setTimeout(resolve, 25));
        }
        report.push({ file: `${entry.trackId}/${entry.recording}`, loaded: player.isLoaded, duration: player.duration });
        player.remove();
      }
      return report;
    },
    trackDurations: () => Object.fromEntries(TRACKS.map((track) => [track.id, track.durationSec])),
  };
  (window as unknown as { __bench: typeof hook }).__bench = hook;
}
