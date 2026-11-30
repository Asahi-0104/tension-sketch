// The Tempo stepper of the Figma file: minus, "{n} BPM", plus. One BPM per tap.
// At the lowest and highest tempo the matching button is faded and does nothing.

import { Pressable, StyleSheet, View } from 'react-native';

import { colors, Icon, radius, type IconName } from '@/theme';

import { AppText } from './AppText';

interface TempoStepperProps {
  value: number;
  min: number;
  max: number;
  onChange: (bpm: number) => void;
}

export function TempoStepper({ value, min, max, onChange }: TempoStepperProps) {
  return (
    <View style={styles.field} testID="tempo-stepper">
      <StepButton icon="minus" label="Slower" disabled={value <= min} onPress={() => onChange(value - 1)} testID="tempo-minus" />
      <AppText variant="body" style={styles.value} testID="tempo-value">
        {value} BPM
      </AppText>
      <StepButton icon="plus" label="Faster" disabled={value >= max} onPress={() => onChange(value + 1)} testID="tempo-plus" />
    </View>
  );
}

interface StepButtonProps {
  icon: IconName;
  label: string;
  disabled: boolean;
  onPress: () => void;
  testID: string;
}

function StepButton({ icon, label, disabled, onPress, testID }: StepButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      // The touch area is 40 wide and as high as the field (46). hitSlop widens it to 44.
      hitSlop={{ left: 2, right: 2 }}
      style={styles.hit}
      testID={testID}
    >
      {({ pressed }) => (
        <View style={[styles.tile, pressed ? styles.tilePressed : null, disabled ? styles.tileDisabled : null]}>
          <Icon name={icon} size={16} color={colors.ink1} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: {
    height: 48,
    borderRadius: radius.control,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    overflow: 'hidden',
  },
  hit: { width: 40, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  tile: {
    width: 30,
    height: 30,
    borderRadius: radius.small,
    backgroundColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tilePressed: { backgroundColor: colors.controlOff },
  tileDisabled: { opacity: 0.4 },
  value: { flex: 1, textAlign: 'center' },
});
