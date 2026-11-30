// A small floating panel that opens under a control, as the key menu and the
// chord picker do in the Figma file. It lies over the rest of the screen and
// does not push content down. A tap anywhere outside closes it.

import { useCallback, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { colors, layout, radius, shadowCard } from '@/theme';

/** Where the control sits on the screen, measured when the panel opens. */
export interface AnchorBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Remembers a control and measures where it is when its panel is opened. */
export function useAnchor(): {
  ref: RefObject<ComponentRef<typeof View> | null>;
  anchor: AnchorBox | null;
  open: () => void;
  close: () => void;
} {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<AnchorBox | null>(null);
  const open = useCallback(() => {
    ref.current?.measureInWindow((x, y, width, height) => setAnchor({ x, y, width, height }));
  }, []);
  const close = useCallback(() => setAnchor(null), []);
  return { ref, anchor, open, close };
}

interface PopoverProps {
  /** null means closed. */
  anchor: AnchorBox | null;
  onClose: () => void;
  /** Width of the panel. Leave out to use the width of the control. */
  width?: number;
  children: ReactNode;
  testID?: string;
}

/** The gap between a control and its panel, as in Figma. */
const GAP = 6;

export function Popover({ anchor, onClose, width, children, testID }: PopoverProps) {
  const window = useWindowDimensions();
  if (!anchor) return null;
  const panelWidth = width ?? anchor.width;
  // The panel opens under the control, left edges aligned, and stays inside the side padding.
  const left = Math.max(layout.side, Math.min(anchor.x, window.width - layout.side - panelWidth));
  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" testID="popover-backdrop" />
      <View style={[styles.panel, { left, top: anchor.y + anchor.height + GAP, width: panelWidth }]} testID={testID}>
        {children}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    padding: 6,
    ...shadowCard,
  },
});
