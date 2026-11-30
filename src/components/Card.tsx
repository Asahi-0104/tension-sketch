// The white card of the Figma file: surface fill, radius 16 (or 20 for the larger
// panels), and the soft card shadow. Also the 1 px divider used between rows.

import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, shadowCard } from '@/theme';

interface CardProps {
  children: ReactNode;
  /** 'panel' is the larger variant with radius 20, used around charts. */
  kind?: 'card' | 'panel';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Card({ children, kind = 'card', style, testID }: CardProps) {
  return (
    <View style={[styles.card, kind === 'panel' ? styles.panel : null, style]} testID={testID}>
      {children}
    </View>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.bgSurface, borderRadius: radius.card, ...shadowCard },
  panel: { borderRadius: radius.panel },
  divider: { height: 1, backgroundColor: colors.line },
});
