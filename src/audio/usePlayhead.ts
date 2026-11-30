// A position in seconds that follows the sound of one play button smoothly.
//
// The player reports its position about every 50 ms. Between two reports the value
// keeps gliding forward at normal speed, so a playhead that reads it moves evenly
// and stays close to the sound (requirement 5: within 0.1 s).

import { useEffect } from 'react';
import { cancelAnimation, Easing, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { audio } from './index';

/**
 * How long the value keeps gliding after a report, in seconds.
 * The next report normally arrives after 50 ms and starts a new glide from the
 * reported position. The glide is much longer than that on purpose: when a report
 * is late (a browser reports only about four times a second), the playhead keeps
 * moving with the sound instead of stopping and jumping. A pause or a stop cancels the glide.
 */
const GLIDE_SEC = 0.5;

interface PlayheadOptions {
  /** The play button whose sound is followed, for example 'compare'. */
  owner: string;
  /** While true (the user is dragging the scrubber) the sound does not move the value. */
  held?: SharedValue<boolean>;
}

export function usePlayhead({ owner, held }: PlayheadOptions): SharedValue<number> {
  const position = useSharedValue(0);

  useEffect(() => {
    let wasPlaying = false;
    const update = () => {
      const snapshot = audio.getSnapshot();
      const mine = snapshot.playing && snapshot.owner === owner;
      if (!mine) {
        if (wasPlaying) {
          // The sound stopped or was paused: stay where the player says it is.
          cancelAnimation(position);
          if (!held?.value) position.set(snapshot.positionSec);
        }
        wasPlaying = false;
        return;
      }
      if (held?.value) return;
      if (wasPlaying) {
        // How far the drawn position had drifted from the reported one, for the Dev checks screen.
        audio.reportPlayheadError((position.value - snapshot.positionSec) * 1000);
      }
      wasPlaying = true;
      position.set(snapshot.positionSec);
      position.set(withTiming(snapshot.positionSec + GLIDE_SEC, { duration: GLIDE_SEC * 1000, easing: Easing.linear }));
    };
    return audio.subscribe(update);
  }, [owner, position, held]);

  return position;
}
