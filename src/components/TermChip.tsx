// The Term chip of the Figma file: a glossary term with an info icon.
// Tapping it opens the Learn screen at that term.

import { Pressable, StyleSheet } from 'react-native';

import { colors, Icon, radius } from '@/theme';

import { AppText } from './AppText';

interface TermChipProps {
  term: string;
  onPress: () => void;
  testID?: string;
}

export function TermChip({ term, onPress, testID }: TermChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${term}, open in the glossary`}
      onPress={onPress}
      // The chip is 30 high. hitSlop makes the touch target 44.
      hitSlop={{ top: 7, bottom: 7 }}
      testID={testID}
      style={styles.chip}
    >
      <AppText variant="smallStrong">{term}</AppText>
      <Icon name="info" size={16} color={colors.ink2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: 30,
    borderRadius: radius.pill,
    backgroundColor: colors.bgRaised,
    borderWidth: 1,
    borderColor: colors.line,
    paddingLeft: 12,
    paddingRight: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
  },
});
