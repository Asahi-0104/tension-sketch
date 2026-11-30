// The bottom Tab bar of the Figma file: Tracks, Sketch, Learn.
// Only the colours change for the active tab: its icon is coral and its label is dark.

import { Pressable, StyleSheet, View } from 'react-native';

import { colors, Icon, layout, type IconName } from '@/theme';

import { AppText } from './AppText';

export type TabName = 'tracks' | 'sketch' | 'learn';

const tabs: { name: TabName; label: string; icon: IconName }[] = [
  { name: 'tracks', label: 'Tracks', icon: 'tracks' },
  { name: 'sketch', label: 'Sketch', icon: 'sketch' },
  { name: 'learn', label: 'Learn', icon: 'learn' },
];

interface TabBarProps {
  active: TabName;
  onPress: (tab: TabName) => void;
}

export function TabBar({ active, onPress }: TabBarProps) {
  // The bar is 80 high "including the bottom inset" (Appendix B, and the Figma frames,
  // which are drawn for an iPhone with a home indicator): 63 for the tabs and 17
  // below them. The inset is not added on top of that. The labels end 24 points
  // above the bottom edge, clear of the home indicator, which sits 8 to 13 points above it.
  // (Until 2026-11-30 the real inset was added, which made the bar 97 high on such a phone.)
  const height = layout.tabBarContentHeight + layout.tabBarMinBottom;
  return (
    <View style={[styles.bar, { height }]} accessibilityRole="tablist">
      {tabs.map((tab) => {
        const selected = tab.name === active;
        return (
          <Pressable
            key={tab.name}
            accessibilityRole="tab"
            aria-selected={selected}
            onPress={() => onPress(tab.name)}
            style={styles.tab}
            testID={`tab-${tab.name}`}
          >
            <Icon name={tab.icon} size={24} color={selected ? colors.signalStrong : colors.ink3} />
            <AppText variant="micro" color={selected ? colors.ink1 : colors.ink3}>
              {tab.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.bgBase,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  tab: { flex: 1, height: 52, paddingTop: 4, paddingBottom: 6, alignItems: 'center', gap: 4 },
});
