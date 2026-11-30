// The round Play button of the Figma file (44 x 44). It shows Play while silent
// and Pause, on coral, while its sound is playing.

import { Pressable, StyleSheet } from 'react-native';

import { colors, Icon, radius } from '@/theme';

interface PlayButtonProps {
  playing: boolean;
  onPress: () => void;
  /** What a screen reader says while the button shows Play, for example "Play ending A". */
  label?: string;
  /** What it says while the button shows Pause. */
  pauseLabel?: string;
  testID?: string;
}

export function PlayButton({ playing, onPress, label = 'Play', pauseLabel = 'Pause', testID }: PlayButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={playing ? pauseLabel : label}
      onPress={onPress}
      testID={testID}
      style={[styles.circle, playing ? styles.pause : styles.play]}
    >
      {playing ? (
        <Icon name="pause" size={20} color={colors.bgBase} />
      ) : (
        <Icon name="play" size={20} color={colors.ink1} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  play: { backgroundColor: colors.bgRaised, borderWidth: 1, borderColor: colors.line },
  pause: { backgroundColor: colors.signal },
});
