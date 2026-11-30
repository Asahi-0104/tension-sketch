// The frame every screen shares, as in the Figma frames:
//   safe area at the top, an optional app bar, the body, and an optional footer with buttons.
// The body scrolls only when its content is taller than the space it has.

import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, layout, useScreenInsets } from '@/theme';

interface ScreenProps {
  children: ReactNode;
  /** The app bar, or the logo header on Tracks. */
  appBar?: ReactNode;
  /** Buttons pinned to the bottom of the screen. */
  footer?: ReactNode;
  /** A block that takes the bottom of the screen edge to edge, such as the sheet on Lift. */
  bottom?: ReactNode;
  /** Vertical space between the blocks of the body. */
  gap?: number;
  /** Set to false while a finger is drawing or dragging, so the page cannot scroll under it. */
  scrollEnabled?: boolean;
  /** True on screens inside the tab bar: the tab bar already covers the bottom inset. */
  insideTabs?: boolean;
  bodyStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Screen({
  children,
  appBar,
  footer,
  bottom,
  gap = 16,
  scrollEnabled = true,
  insideTabs = false,
  bodyStyle,
  testID,
}: ScreenProps) {
  const insets = useScreenInsets();
  // In Figma the footer has 28 below its last button. On an iPhone the home indicator needs at least its inset.
  const footerBottom = insideTabs ? 12 : Math.max(28, insets.bottom);
  return (
    <View style={[styles.screen, { paddingTop: insets.top }]} testID={testID}>
      {appBar}
      <ScrollView
        style={styles.body}
        contentContainerStyle={[styles.bodyContent, { gap }, bodyStyle]}
        scrollEnabled={scrollEnabled}
        alwaysBounceVertical={false}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      {footer ? <View style={[styles.footer, { paddingBottom: footerBottom }]}>{footer}</View> : null}
      {bottom}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgBase },
  body: { flex: 1 },
  bodyContent: { paddingHorizontal: layout.side, paddingTop: 8, paddingBottom: 12 },
  footer: { paddingHorizontal: layout.side, paddingTop: 8, gap: 8 },
});
