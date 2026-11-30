// One track: a wave icon tile, the track name and one line of details.
// On the Tracks screen it is a row that can be tapped (with a chevron).
// On Track details it is the card at the top (coral icon, no chevron).

import { Pressable, StyleSheet, View } from 'react-native';

import { colors, Icon, radius } from '@/theme';

import { AppText } from './AppText';

interface TrackRowProps {
  name: string;
  /** For example "16 bars, 124 BPM, A minor". */
  details: string;
  /** Makes the row a button and shows the chevron. */
  onPress?: () => void;
  /** The wave icon is coral on the Track details card and grey in the list. */
  iconColor?: string;
  testID?: string;
}

export function TrackRow({ name, details, onPress, iconColor = colors.ink2, testID }: TrackRowProps) {
  const content = (
    <>
      <View style={styles.tile}>
        <Icon name="wave" size={20} color={iconColor} />
      </View>
      <View style={styles.text}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {name}
        </AppText>
        <AppText variant="small" color={colors.ink2} numberOfLines={1}>
          {details}
        </AppText>
      </View>
      {onPress ? <Icon name="chevron" size={18} color={colors.ink3} /> : null}
    </>
  );
  if (!onPress) {
    return (
      <View style={styles.row} testID={testID}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${details}`}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.row, pressed ? styles.pressed : null]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 66, paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  pressed: { backgroundColor: colors.bgRaised },
  tile: {
    width: 40,
    height: 40,
    borderRadius: radius.control,
    backgroundColor: colors.bgRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
});
