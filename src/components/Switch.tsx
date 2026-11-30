// The Switch of the Figma file: a 48 x 28 track with a 22 px white knob.
// Coral when on, grey when off.

import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { colors, radius } from '@/theme';

interface SwitchProps {
  value: boolean;
  onChange: (value: boolean) => void;
  /** What a screen reader says, for example "Swap the last chord". */
  label?: string;
  testID?: string;
}

/** How far the knob travels between off (left 3) and on (left 23). */
const TRAVEL = 20;

export function Switch({ value, onChange, label, testID }: SwitchProps) {
  // The knob slides instead of jumping. The position lives in a shared value
  // so the slide runs without re-rendering the component.
  const offset = useSharedValue(value ? TRAVEL : 0);
  useEffect(() => {
    offset.set(withTiming(value ? TRAVEL : 0, { duration: 120 }));
  }, [value, offset]);
  const knobStyle = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      aria-checked={value}
      onPress={() => onChange(!value)}
      // The track is 28 high. hitSlop makes the touch target 44.
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
      testID={testID}
      style={[styles.track, { backgroundColor: value ? colors.signal : colors.controlOff }]}
    >
      <Animated.View style={[styles.knob, knobStyle]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: { width: 48, height: 28, borderRadius: radius.pill },
  knob: {
    position: 'absolute',
    left: 3,
    top: 3,
    width: 22,
    height: 22,
    borderRadius: radius.pill,
    backgroundColor: colors.bgSurface,
  },
});
