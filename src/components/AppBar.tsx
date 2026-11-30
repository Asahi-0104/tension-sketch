// The App bar of the Figma file: an optional back chevron and a title, 52 high.

import { Pressable, StyleSheet, View } from 'react-native';

import { colors, Icon, layout } from '@/theme';

import { AppText } from './AppText';

interface AppBarProps {
  title: string;
  /** Shows the back chevron and is called when it is tapped. */
  onBack?: () => void;
}

export function AppBar({ title, onBack }: AppBarProps) {
  return (
    <View style={styles.bar}>
      {onBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={onBack}
          // The back area is 32 x 40 in Figma. hitSlop makes the touch target at least 44.
          hitSlop={{ top: 6, bottom: 6, left: 12, right: 4 }}
          style={styles.back}
          testID="app-bar-back"
        >
          <Icon name="back" size={24} color={colors.ink1} />
        </Pressable>
      ) : null}
      <AppText variant="title" numberOfLines={1} style={styles.title} accessibilityRole="header">
        {title}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: layout.appBarHeight,
    paddingHorizontal: layout.side,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  back: { width: 32, height: 40, justifyContent: 'center' },
  title: { flex: 1 },
});
