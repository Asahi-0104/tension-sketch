// Safe areas: the space the phone keeps for the status bar (top) and the home
// indicator (bottom). On the iPhone these come from the device.

import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** The blank strip at the top of every Figma frame, where the status bar is. */
const FIGMA_STATUS_BAR = 44;

export function useScreenInsets(): { top: number; bottom: number } {
  const insets = useSafeAreaInsets();
  if (Platform.OS === 'web') {
    // The web build exists only for the test bench (section 16.3). A browser has
    // no status bar, so the bench keeps the same 44 px strip as the Figma frames.
    // That lets a bench screenshot be laid over a Figma frame. The iPhone is not affected.
    return { top: Math.max(insets.top, FIGMA_STATUS_BAR), bottom: insets.bottom };
  }
  return { top: insets.top, bottom: insets.bottom };
}
