// The Chord chip of the Figma file: a chip that shows one chord and opens a
// picker with six chords, in two rows of three. The chosen chord is coral.

import { Pressable, StyleSheet, View } from 'react-native';

import { colors, Icon, radius } from '@/theme';

import { AppText } from './AppText';
import { Popover, useAnchor } from './Popover';

interface ChordChipProps {
  value: string;
  /** The six chords of the track's key. */
  options: string[];
  onChange: (chord: string) => void;
  /** Which of the four chips this is (0 to 3), for the test bench. */
  index: number;
}

const PICKER_WIDTH = 166;

export function ChordChip({ value, options, onChange, index }: ChordChipProps) {
  const { ref, anchor, open, close } = useAnchor();
  const isOpen = anchor !== null;
  const rows = [options.slice(0, 3), options.slice(3, 6)];
  return (
    <>
      <Pressable
        ref={ref}
        accessibilityRole="button"
        accessibilityLabel={`Chord ${index + 1}: ${value}`}
        aria-expanded={isOpen}
        onPress={open}
        // The chip is 38 high. hitSlop makes the touch target 44.
        hitSlop={{ top: 3, bottom: 3 }}
        style={styles.chip}
        testID={`chord-chip-${index}`}
      >
        <AppText variant="bodyStrong">{value}</AppText>
        <Icon name="chevron-down" size={14} color={colors.ink2} />
        {/* Open: a 1.5 px dark outline drawn over the chip, so the chip keeps its size. */}
        {isOpen ? <View style={styles.outline} pointerEvents="none" /> : null}
      </Pressable>
      <Popover anchor={anchor} onClose={close} width={PICKER_WIDTH} testID="chord-picker">
        <View style={styles.rows}>
          {rows.map((row, rowIndex) => (
            <View key={rowIndex} style={styles.row}>
              {row.map((option) => {
                const selected = option === value;
                return (
                  <Pressable
                    key={option}
                    accessibilityRole="menuitem"
                    aria-selected={selected}
                    onPress={() => {
                      onChange(option);
                      close();
                    }}
                    // An option is 48 x 40. hitSlop makes the touch target 44 high.
                    hitSlop={{ top: 2, bottom: 2 }}
                    style={({ pressed }) => [
                      styles.option,
                      selected ? styles.optionSelected : null,
                      pressed && !selected ? styles.optionPressed : null,
                    ]}
                    testID={`chord-option-${option}`}
                  >
                    <AppText variant="bodyStrong" color={selected ? colors.onSignal : colors.ink1}>
                      {option}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      </Popover>
    </>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: 38,
    borderRadius: radius.chip,
    backgroundColor: colors.bgRaised,
    paddingLeft: 12,
    paddingRight: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  outline: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.chip,
    borderWidth: 1.5,
    borderColor: colors.ink1,
  },
  rows: { gap: 4 },
  row: { flexDirection: 'row', gap: 4 },
  option: {
    width: 48,
    height: 40,
    borderRadius: radius.small,
    backgroundColor: colors.bgRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionSelected: { backgroundColor: colors.signal },
  optionPressed: { backgroundColor: colors.line },
});
