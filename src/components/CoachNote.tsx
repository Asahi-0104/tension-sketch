// A short note with a small icon tile, as under the Compare chart and on the move
// screens. The icon is a coral bulb, or a mint check when there is nothing to fix.

import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, Icon, radius } from '@/theme';

import { AppText } from './AppText';

interface CoachNoteProps {
  /** An optional bold first line, such as "Why it builds tension". */
  title?: string;
  text: string;
  /** 'check' is used for success: the track already matches the curve. */
  icon?: 'bulb' | 'check';
  /** Colour of the text. Under a title it is the secondary text colour. */
  textColor?: string;
  children?: ReactNode;
  testID?: string;
}

export function CoachNote({ title, text, icon = 'bulb', textColor = colors.ink1, children, testID }: CoachNoteProps) {
  return (
    <View style={styles.row}>
      <View style={styles.tile}>
        <Icon name={icon} size={18} color={icon === 'check' ? colors.mint : colors.signalStrong} />
      </View>
      <View style={[styles.text, title ? styles.withTitle : null]}>
        {title ? <AppText variant="smallStrong">{title}</AppText> : null}
        <AppText variant="small" color={textColor} testID={testID}>
          {text}
        </AppText>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  tile: {
    width: 32,
    height: 32,
    borderRadius: radius.chip,
    backgroundColor: colors.bgRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1 },
  withTitle: { gap: 4 },
});
