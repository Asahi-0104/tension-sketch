// The transport row under the Compare chart (Figma frame 05):
// a play button, a scrubber, and the time read-out "0:15 / 0:31".
// Also the playhead that is drawn over the chart. Both read the same position.

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedReaction, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { barsAt } from '@/audio/timing';
import { formatTime } from '@/engine/describe';
import type { ChartGeometry } from '@/engine/geometry';
import { colors, radius } from '@/theme';

import { AppText } from './AppText';
import { PlayButton } from './PlayButton';

interface TransportProps {
  playing: boolean;
  onToggle: () => void;
  /** The position in seconds. It follows the sound, and the scrubber can move it. */
  position: SharedValue<number>;
  /** True while the scrubber is being dragged. */
  held: SharedValue<boolean>;
  durationSec: number;
  /** Called when the scrubber is let go, with the new position in seconds. */
  onSeek: (seconds: number) => void;
}

const KNOB = 14;

export function Transport({ playing, onToggle, position, held, durationSec, onSeek }: TransportProps) {
  const trackWidth = useSharedValue(0);
  const [shownSeconds, setShownSeconds] = useState(0);

  // The read-out changes once a second, so React is only told when the whole second changes.
  useAnimatedReaction(
    () => Math.round(position.value),
    (now, before) => {
      if (now !== before) scheduleOnRN(setShownSeconds, now);
    },
  );

  const scrub = usePanGesture({
    minDistance: 0,
    maxPointers: 1,
    shouldCancelWhenOutside: false,
    // The track is 4 high. hitSlop makes the touch area 44 high.
    hitSlop: { top: 14, bottom: 14, left: 8, right: 8 },
    onBegin: (event) => {
      'worklet';
      held.set(true);
      const fraction = trackWidth.value > 0 ? Math.min(1, Math.max(0, event.x / trackWidth.value)) : 0;
      position.set(fraction * durationSec);
    },
    onUpdate: (event) => {
      'worklet';
      const fraction = trackWidth.value > 0 ? Math.min(1, Math.max(0, event.x / trackWidth.value)) : 0;
      position.set(fraction * durationSec);
    },
    onFinalize: () => {
      'worklet';
      if (!held.value) return;
      held.set(false);
      scheduleOnRN(onSeek, position.value);
    },
  });

  const progressStyle = useAnimatedStyle(() => {
    const fraction = durationSec > 0 ? Math.min(1, Math.max(0, position.value / durationSec)) : 0;
    return { width: fraction * trackWidth.value };
  });
  const knobStyle = useAnimatedStyle(() => {
    const fraction = durationSec > 0 ? Math.min(1, Math.max(0, position.value / durationSec)) : 0;
    return { transform: [{ translateX: fraction * trackWidth.value - KNOB / 2 }] };
  });

  return (
    <View style={styles.row}>
      <PlayButton playing={playing} onPress={onToggle} label="Play the loop" pauseLabel="Pause the loop" testID="transport-play" />
      <GestureDetector gesture={scrub}>
        <View style={styles.scrubber} testID="scrubber" accessibilityRole="adjustable" accessibilityLabel="Position in the loop">
          <View
            style={styles.track}
            onLayout={(event) => trackWidth.set(event.nativeEvent.layout.width)}
          >
            <Animated.View style={[styles.progress, progressStyle]} />
          </View>
          <Animated.View style={[styles.knob, knobStyle]} />
        </View>
      </GestureDetector>
      <AppText variant="micro" color={colors.ink2} testID="transport-time">
        {formatTime(shownSeconds)} / {formatTime(durationSec)}
      </AppText>
    </View>
  );
}

interface PlayheadProps {
  g: ChartGeometry;
  position: SharedValue<number>;
  bpm: number;
  playing: boolean;
}

const PILL_WIDTH = 39;

/**
 * The vertical line over the chart with the "bar N" label on top of it.
 * Before the loop has been played or scrubbed, the line rests at the left edge
 * without its label, so that the label does not cover "More tension".
 */
export function Playhead({ g, position, bpm, playing }: PlayheadProps) {
  const [bar, setBar] = useState(1);
  const [atStart, setAtStart] = useState(true);

  useAnimatedReaction(
    () => Math.min(g.lastBar, Math.max(1, Math.floor(barsAt(position.value, bpm)) + 1)),
    (now, before) => {
      if (now !== before) scheduleOnRN(setBar, now);
    },
  );
  useAnimatedReaction(
    () => position.value < 0.02,
    (now, before) => {
      if (now !== before) scheduleOnRN(setAtStart, now);
    },
  );
  const showLabel = playing || !atStart;

  const lineStyle = useAnimatedStyle(() => {
    const x = Math.min(g.dropX, Math.max(0, barsAt(position.value, bpm) * g.barWidth));
    return { transform: [{ translateX: x - 0.75 }] };
  });
  // "bar 9" needs 39 px, "bar 16" a little more.
  const pillWidth = bar >= 10 ? PILL_WIDTH + 6 : PILL_WIDTH;
  const pillStyle = useAnimatedStyle(() => {
    const x = Math.min(g.dropX, Math.max(0, barsAt(position.value, bpm) * g.barWidth));
    // The pill is centred on the line, but stays inside the chart.
    const left = Math.min(g.width - pillWidth, Math.max(0, x - pillWidth / 2));
    return { width: pillWidth, transform: [{ translateX: left }] };
  });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[styles.playheadLine, { top: 22 * g.scale, height: g.baselineY - 22 * g.scale }, lineStyle]} />
      {showLabel ? (
        <Animated.View style={[styles.pill, pillStyle]}>
          <AppText variant="micro" color={colors.bgSurface} testID="playhead-bar">
            bar {bar}
          </AppText>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 12 },
  // In Figma the track is 170 wide inside a 201 wide scrubber: 31 are left free at its end.
  scrubber: { flex: 1, height: 16, justifyContent: 'center', paddingRight: 31 },
  track: { height: 4, borderRadius: radius.bar, backgroundColor: colors.line, overflow: 'hidden' },
  progress: { height: 4, borderRadius: radius.bar, backgroundColor: colors.ink1 },
  knob: {
    position: 'absolute',
    left: 0,
    top: 1,
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: colors.bgSurface,
  },
  playheadLine: { position: 'absolute', left: 0, width: 1.5, borderRadius: 1, backgroundColor: colors.ink1 },
  pill: {
    position: 'absolute',
    left: 0,
    top: 4,
    width: PILL_WIDTH,
    height: 16,
    borderRadius: radius.tag,
    backgroundColor: colors.ink1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
