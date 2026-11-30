// The sheet at the bottom of the Lift screen once the lift is complete (Figma frames 08 and 20):
// a white block with rounded top corners, a small grabber, one line of text and a button.
// It is part of the normal layout: it does not cover the content and has no dimming layer.

import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, layout, shadowCard, useScreenInsets } from '@/theme';

import { AppText } from './AppText';

interface BottomSheetProps {
  text: string;
  /** The button of the sheet. */
  children: ReactNode;
  testID?: string;
}

export function BottomSheet({ text, children, testID }: BottomSheetProps) {
  const insets = useScreenInsets();
  return (
    <View style={[styles.sheet, { paddingBottom: Math.max(28, insets.bottom) }]} testID={testID}>
      <View style={styles.grabber} />
      <AppText variant="bodyStrong" style={styles.text} testID="sheet-text">
        {text}
      </AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: colors.bgSurface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 10,
    paddingHorizontal: layout.side,
    gap: 14,
    alignItems: 'center',
    ...shadowCard,
  },
  grabber: { width: 36, height: 4, borderRadius: 2, backgroundColor: colors.line },
  text: { textAlign: 'center' },
});
