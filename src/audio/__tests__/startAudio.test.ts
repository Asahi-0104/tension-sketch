// What the app sets up once at start (requirement 5, section 16.2):
//   - sound plays with the iPhone ringer switch off
//   - sending the app to the background stops playback
// Whether the phone really plays with the ringer off can only be heard on the phone
// (docs/FINAL_CHECK.md, part D). This test proves that the app asks for it.

import { setAudioModeAsync } from 'expo-audio';
import { AppState } from 'react-native';

import { audio, startAudio } from '../index';

jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(),
  setAudioModeAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-router', () => ({ useFocusEffect: jest.fn() }));
jest.mock('../assets', () => ({ getAudioSource: jest.fn() }));

test('startAudio asks for sound in silent mode and stops playback in the background', () => {
  const listen = jest.spyOn(AppState, 'addEventListener');
  const stop = jest.spyOn(audio, 'stop');

  startAudio();
  expect(setAudioModeAsync).toHaveBeenCalledWith({ playsInSilentMode: true });

  const call = listen.mock.calls.find(([type]) => type === 'change');
  expect(call).toBeDefined();
  const onChange = call![1] as (state: string) => void;

  // Coming to the front does nothing.
  onChange('active');
  expect(stop).not.toHaveBeenCalled();
  // The app switcher (inactive) and the background both stop the sound.
  onChange('inactive');
  expect(stop).toHaveBeenCalledTimes(1);
  onChange('background');
  expect(stop).toHaveBeenCalledTimes(2);

  // A second call sets nothing up again.
  startAudio();
  expect(setAudioModeAsync).toHaveBeenCalledTimes(1);
  expect(listen.mock.calls.filter(([type]) => type === 'change')).toHaveLength(1);
});
