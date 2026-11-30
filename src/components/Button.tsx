// The Button component of the Figma file: Primary (coral), Secondary (pale, with a border)
// and Quiet (no fill). 52 high, full width, radius 16.

import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { colors, Icon, layout, radius, type IconName } from '@/theme';

import { AppText } from './AppText';

type ButtonKind = 'primary' | 'secondary' | 'quiet';

interface ButtonProps {
  label: string;
  onPress: () => void;
  kind?: ButtonKind;
  /** A disabled button does nothing and is drawn faded. */
  disabled?: boolean;
  /** Optional icon in front of the label. */
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

// Fill, pressed fill, border and text colour of each kind (Figma component 6:149).
const looks = {
  primary: { fill: colors.signal, pressed: colors.signalPressed, border: undefined, text: colors.onSignal },
  secondary: { fill: colors.bgRaised, pressed: colors.line, border: colors.line, text: colors.ink1 },
  quiet: { fill: 'transparent', pressed: colors.bgRaised, border: undefined, text: colors.ink2 },
} as const;

export function Button({ label, onPress, kind = 'primary', disabled = false, icon, style, testID }: ButtonProps) {
  const look = looks[kind];
  return (
    <Pressable
      accessibilityRole="button"
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: pressed ? look.pressed : look.fill },
        look.border ? { borderWidth: 1, borderColor: look.border } : null,
        disabled ? styles.disabled : null,
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={20} color={look.text} /> : null}
      <AppText variant="button" color={look.text} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: layout.buttonHeight,
    borderRadius: radius.card,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    alignSelf: 'stretch',
  },
  // The disabled look of Figma frame 03: the whole button at 40%.
  disabled: { opacity: 0.4 },
});
