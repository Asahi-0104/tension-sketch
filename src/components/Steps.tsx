// The Steps indicator of the Figma file: three bars with a label under each.
// The current step has a coral bar, finished steps a dark grey bar, later steps a pale bar.

import { StyleSheet, View } from 'react-native';

import { colors, radius } from '@/theme';

import { AppText } from './AppText';

export type StepName = 'draw' | 'compare' | 'build';

const steps: { name: StepName; label: string }[] = [
  { name: 'draw', label: 'Draw' },
  { name: 'compare', label: 'Compare' },
  { name: 'build', label: 'Build' },
];

interface StepsProps {
  current: StepName;
}

export function Steps({ current }: StepsProps) {
  const currentIndex = steps.findIndex((step) => step.name === current);
  return (
    <View style={styles.row} accessibilityLabel={`Step ${currentIndex + 1} of 3: ${steps[currentIndex].label}`}>
      {steps.map((step, index) => {
        const barColor =
          index === currentIndex ? colors.signalStrong : index < currentIndex ? colors.ink2 : colors.line;
        return (
          <View key={step.name} style={styles.column}>
            <View style={[styles.bar, { backgroundColor: barColor }]} />
            <AppText variant="micro" color={index === currentIndex ? colors.ink1 : colors.ink3}>
              {step.label}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { height: 24, flexDirection: 'row', gap: 6 },
  column: { flex: 1, alignItems: 'center', gap: 6 },
  bar: { alignSelf: 'stretch', height: 4, borderRadius: radius.bar },
});
