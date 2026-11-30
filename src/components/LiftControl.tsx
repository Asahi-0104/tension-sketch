// The drop slider of the Lift screen (requirement 4; Figma frames 07, 08, 19, 20;
// specification section 9.5). It is laid over the tension chart:
//   - a round dark handle in the middle of the selected zone, resting on top of the track,
//   - a small pill next to it: "Drag up", then "+N to add",
//   - a dotted path from the handle up to the curve,
//   - an invisible drag zone: the zone plus 10 px on each side, over the full chart height.
//
// A vertical drag anywhere in the drag zone moves the handle with the finger.
// `progress` goes from 0 (on the track) to 1 (on the curve) and cannot leave that range,
// so the handle cannot leave the chart. Only the bars of the zone change.
// The zone is a parameter: this works on bars 13 to 16, bars 5 to 8, one bar, or all 16.
//
// The handle follows the finger on the UI thread (worklets and a shared value).
// The store is told the new value only when the finger lifts.

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedProps,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { barCentreX, barStartX, valueToY, type ChartGeometry } from '@/engine/geometry';
import { clampProgress, releaseProgress, zoneCentreBar } from '@/engine/lift';
import type { Zone } from '@/engine/types';
import { colors, Icon, layout, radius } from '@/theme';

import { AppText } from './AppText';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const HANDLE = 28;
/** The pill starts this far left of the handle's left edge, as in Figma. */
const PILL_OFFSET = 72;
const PILL_HEIGHT = 18;
/** A touch that moves less than this is a tap. */
const TAP_SLOP = 6;

interface LiftControlProps {
  g: ChartGeometry;
  zone: Zone;
  /** The track totals and the curve, 16 values each. */
  totals: number[];
  curve: number[];
  /** 0 to 1. Updated on the UI thread while the finger moves. */
  progress: SharedValue<number>;
  /** The progress when the screen opens (the value kept in the store). */
  initialProgress: number;
  /** Called when the finger lifts, with the progress the handle was left at. */
  onRelease: (progress: number) => void;
  /** Called when a drag starts and ends, so the screen can stop scrolling meanwhile. */
  onDraggingChange?: (dragging: boolean) => void;
}

/** A series of bar values read at a position that may lie between two bars (the middle of a zone). */
function valueAtBar(values: number[], bar: number): number {
  const low = Math.floor(bar);
  const high = Math.ceil(bar);
  if (low === high) return values[low - 1];
  return (values[low - 1] + values[high - 1]) / 2;
}

export function LiftControl({ g, zone, totals, curve, progress, initialProgress, onRelease, onDraggingChange }: LiftControlProps) {
  // Where the handle sits: the horizontal centre of the zone.
  const centreBar = zoneCentreBar(zone);
  const x = barCentreX(g, centreBar);
  // Its height: on the track at progress 0, on the curve at progress 1.
  const trackValue = valueAtBar(totals, centreBar);
  const gapValue = Math.max(0, valueAtBar(curve, centreBar) - trackValue);
  const restY = valueToY(g, trackValue);
  const targetY = valueToY(g, trackValue + gapValue);
  const travel = Math.max(1, restY - targetY);

  // The number on the pill: how many points the lift adds in the last bar of the zone.
  const fullAdd = curve[zone.end - 1] - totals[zone.end - 1];
  const [shownAdd, setShownAdd] = useState(Math.round(initialProgress * fullAdd));
  const [lifted, setLifted] = useState(initialProgress > 0);
  useAnimatedReaction(
    () => Math.round(clampProgress(progress.value) * fullAdd),
    (now, before) => {
      if (now !== before) scheduleOnRN(setShownAdd, now);
    },
  );
  useAnimatedReaction(
    () => progress.value > 0,
    (now, before) => {
      if (now !== before) scheduleOnRN(setLifted, now);
    },
  );

  const startProgress = useSharedValue(0);
  const moved = useSharedValue(0);
  const active = useSharedValue(false);

  const drag = usePanGesture({
    minDistance: 0,
    maxPointers: 1,
    shouldCancelWhenOutside: false,
    onBegin: () => {
      'worklet';
      active.set(true);
      startProgress.set(progress.value);
      moved.set(0);
      if (onDraggingChange) scheduleOnRN(onDraggingChange, true);
    },
    onUpdate: (event) => {
      'worklet';
      moved.set(Math.max(moved.value, Math.abs(event.translationY), Math.abs(event.translationX)));
      // The handle moves exactly as far as the finger: up raises the progress, down lowers it.
      progress.set(clampProgress(startProgress.value - event.translationY / travel));
    },
    onFinalize: () => {
      'worklet';
      if (!active.value) return;
      active.set(false);
      if (onDraggingChange) scheduleOnRN(onDraggingChange, false);
      if (moved.value < TAP_SLOP) {
        // A tap in the drag zone lifts all the way.
        progress.set(withTiming(1, { duration: 220 }));
        scheduleOnRN(onRelease, 1);
        return;
      }
      // At 90% or more the handle snaps to the curve. Otherwise it stays where it was left.
      const released = releaseProgress(progress.value);
      if (released !== progress.value) progress.set(withTiming(released, { duration: 120 }));
      scheduleOnRN(onRelease, released);
    },
  });

  const handleStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -clampProgress(progress.value) * travel }],
  }));

  // The dotted path: from just above the handle up to just under where the handle will end.
  const pathProps = useAnimatedProps(() => {
    const handleTop = restY - clampProgress(progress.value) * travel - HANDLE / 2;
    const from = targetY + 6;
    const to = handleTop - 2;
    return { d: to > from ? `M${x} ${from}V${to}` : 'M0 0' };
  });

  // The drag zone: the zone plus 10 px on each side, at least 44 wide, over the full chart height (section 9.5).
  const zoneLeft = barStartX(g, zone.start);
  const zoneWidth = (zone.end - zone.start + 1) * g.barWidth;
  const dragWidth = Math.max(layout.minTouch, zoneWidth + 20);
  const dragLeft = zoneLeft + zoneWidth / 2 - dragWidth / 2;

  // The pill sits left of the handle. Close to the left edge of the chart it sits on the right instead.
  const pillOnLeft = x - HANDLE / 2 - PILL_OFFSET >= 0;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Svg width={g.width} height={g.height} style={StyleSheet.absoluteFill} pointerEvents="none">
        <AnimatedPath
          animatedProps={pathProps}
          stroke={colors.ink1}
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeDasharray={[0.01, 3]}
          fill="none"
        />
      </Svg>

      <Animated.View style={[styles.handleRow, { top: restY - HANDLE / 2 }, handleStyle]} pointerEvents="none">
        <View
          style={[
            styles.pill,
            pillOnLeft ? { left: x - HANDLE / 2 - PILL_OFFSET } : { left: x + HANDLE / 2 + 5 },
          ]}
        >
          <AppText variant="micro" color={colors.bgSurface} numberOfLines={1} testID="lift-pill">
            {lifted ? `+${shownAdd} to add` : 'Drag up'}
          </AppText>
        </View>
        <View style={[styles.handle, { left: x - HANDLE / 2 }]} testID="lift-handle">
          <Icon name="drag" size={16} color={colors.bgSurface} />
        </View>
      </Animated.View>

      <GestureDetector gesture={drag}>
        <View
          style={[styles.dragZone, { left: dragLeft, width: dragWidth, top: 0, height: g.height }]}
          accessibilityRole="adjustable"
          accessibilityLabel="Lift handle. Drag up to raise the top of your build to your curve."
          testID="lift-drag-zone"
        />
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  handleRow: { position: 'absolute', left: 0, right: 0, height: HANDLE },
  handle: {
    position: 'absolute',
    top: 0,
    width: HANDLE,
    height: HANDLE,
    borderRadius: HANDLE / 2,
    backgroundColor: colors.ink1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    position: 'absolute',
    top: (HANDLE - PILL_HEIGHT) / 2,
    height: PILL_HEIGHT,
    borderRadius: radius.tag,
    backgroundColor: colors.ink1,
    paddingHorizontal: 7,
    justifyContent: 'center',
  },
  dragZone: { position: 'absolute' },
});
