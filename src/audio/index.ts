// Connects the audio controller to expo-audio (requirement 5) and gives the screens
// a few small hooks. API names were checked against the expo-audio 58 documentation
// and its type definitions: createAudioPlayer, setAudioModeAsync, AudioPlayer.play,
// pause, seekTo, muted, currentTime, and the 'playbackStatusUpdate' event.

import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { getAudioSource } from './assets';
import { AudioController, STATUS_INTERVAL_MS, type AudioSnapshot, type PlayerLike } from './controller';

/** The track whose recordings the controller creates players for. */
let currentTrackId = '';

/** The one controller. Every screen plays sound through it. */
export const audio = new AudioController({
  createPlayer: (recording) => {
    const player = createAudioPlayer(getAudioSource(currentTrackId, recording), {
      // A short interval keeps the playhead within 0.1 s of the sound.
      updateInterval: STATUS_INTERVAL_MS,
      // Fetch the whole file before playing, so starting and seeking do not wait for the network.
      downloadFirst: true,
      // Keep the iPhone's audio session active when a sound pauses or ends. Without
      // this, expo-audio lets the session go idle after each pause, and the next tap
      // has to wake it first, which costs time (requirement 5 allows 0.1 s from tap
      // to sound). The option is in expo-audio's type definitions (AudioPlayerOptions).
      keepAudioSessionActive: true,
    });
    return player as unknown as PlayerLike;
  },
  now: () => performance.now(),
});

/** Tells the controller which track is current. Changing the track frees the old players. */
export function setAudioTrack(trackId: string): void {
  if (trackId === currentTrackId) return;
  audio.unloadAll();
  currentTrackId = trackId;
}

let started = false;

/** Called once when the app starts. */
export function startAudio(): void {
  if (started) return;
  started = true;
  // Sound must play with the iPhone ringer switch off (requirement 5).
  setAudioModeAsync({ playsInSilentMode: true }).catch(() => {
    // The audio mode is not available on every platform (the web bench). Playback still works.
  });
  // Sending the app to the background stops playback (section 11.2).
  AppState.addEventListener('change', (state) => {
    if (state !== 'active') audio.stop();
  });
}

/** The controller's state, for a screen. The screen re-renders when it changes. */
export function useAudio(): AudioSnapshot {
  return useSyncExternalStore(audio.subscribe, audio.getSnapshot, audio.getSnapshot);
}

/**
 * For every screen that plays sound: sets the track, preloads the recordings the
 * screen needs when it opens, and stops playback when the screen is left.
 */
export function useScreenAudio(trackId: string, recordings: string[]): void {
  const key = recordings.join(',');
  useEffect(() => {
    setAudioTrack(trackId);
    audio.load(key.split(','));
  }, [trackId, key]);

  useFocusEffect(
    useCallback(() => {
      // Runs when the screen loses focus: another screen, another tab, or going back.
      return () => audio.stop();
    }, []),
  );
}

export { STATUS_INTERVAL_MS } from './controller';
export type { AudioSnapshot } from './controller';
