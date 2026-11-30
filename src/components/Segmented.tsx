// The two-way Segmented control of the Figma file, for example "My track | Famous track"
// and "Before | After".

import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius } from '@/theme';

import { AppText } from './AppText';

interface SegmentedProps {
  labels: [string, string];
  /** 0 selects the first label, 1 the second. */
  active: 0 | 1;
  onChange: (index: 0 | 1) => void;
  testID?: string;
}

export function Segmented({ labels, active, onChange, testID }: SegmentedProps) {
  return (
    <View style={styles.track} testID={testID} accessibilityRole="tablist">
      {labels.map((label, index) => {
        const selected = index === active;
        return (
          <Pressable
            key={label}
            accessibilityRole="tab"
            aria-selected={selected}
            onPress={() => onChange(index as 0 | 1)}
            // The segment is 32 high. hitSlop makes the touch target 44.
            hitSlop={{ top: 6, bottom: 6 }}
            style={[styles.segment, selected ? styles.selected : null]}
            testID={testID ? `${testID}-${index}` : undefined}
          >
            <AppText variant={selected ? 'smallStrong' : 'small'} color={selected ? colors.ink1 : colors.ink2}>
              {label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 40,
    borderRadius: radius.control,
    backgroundColor: colors.bgRaised,
    padding: 4,
    flexDirection: 'row',
    gap: 4,
  },
  segment: { flex: 1, borderRadius: radius.segment, alignItems: 'center', justifyContent: 'center' },
  selected: { backgroundColor: colors.bgSurface },
});
