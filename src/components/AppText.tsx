// Text in one of the 10 text styles of the style guide.
// Usage: <AppText variant="displayM">How your track builds</AppText>

import { Text, type TextProps } from 'react-native';

import { colors, type, type TypeKey } from '@/theme';

interface AppTextProps extends TextProps {
  /** Which of the 10 text styles to use. Default: body. */
  variant?: TypeKey;
  /** A colour from the theme. Default: ink/1. */
  color?: string;
}

export function AppText({ variant = 'body', color = colors.ink1, style, ...rest }: AppTextProps) {
  return <Text {...rest} style={[type[variant], { color }, style]} />;
}
