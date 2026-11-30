// Tracks (Figma frame 01, specification section 12.1): the start screen.
// The user chooses one of the four built-in loops.

import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Card, Divider } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { TrackRow } from '@/components/TrackRow';
import { TRACKS } from '@/data/catalogue';
import { trackLine } from '@/engine/describe';
import { useGo } from '@/navigation/useGo';
import { useSession } from '@/state/store';
import { colors, Icon, radius } from '@/theme';

export default function TracksScreen() {
  const nav = useGo();
  const labels = useSession((state) => state.labels);
  const selectTrack = useSession((state) => state.selectTrack);

  const openTrack = (trackId: string) => {
    selectTrack(trackId);
    nav.go('/track-details');
  };

  return (
    <Screen insideTabs gap={28} bodyStyle={styles.body} testID="screen-tracks">
      <View style={styles.header}>
        {/* Hidden: a long press on the logo opens the Dev checks screen (section 14). */}
        <Pressable
          onLongPress={() => nav.go('/dev')}
          delayLongPress={600}
          // The logo is 30 x 30. hitSlop makes the touch target 44 x 44.
          hitSlop={7}
          style={styles.logo}
          testID="logo"
          accessibilityLabel="Tension Sketch logo"
        >
          <Icon name="sketch" size={18} color={colors.onSignal} />
        </Pressable>
        <AppText variant="title">Tension Sketch</AppText>
      </View>

      <View style={styles.intro}>
        <AppText variant="displayL" accessibilityRole="header">
          Sketch your build-up
        </AppText>
        <AppText variant="body" color={colors.ink2}>
          Choose a loop and sketch how tension should rise before the drop. You will see what your track does and how
          to close the gap.
        </AppText>
      </View>

      <View style={styles.list}>
        <AppText variant="smallStrong" color={colors.ink2}>
          Built-in loops
        </AppText>
        <Card style={styles.card}>
          {TRACKS.map((track, index) => (
            <View key={track.id}>
              {index > 0 ? <Divider /> : null}
              <TrackRow
                name={track.name}
                // The row shows the labels, which the user may have edited on Track details.
                details={trackLine(track.bars, labels[track.id].bpm, labels[track.id].key)}
                onPress={() => openTrack(track.id)}
                testID={`track-${track.id}`}
              />
            </View>
          ))}
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingTop: 12 },
  header: { height: 30, flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: {
    width: 30,
    height: 30,
    borderRadius: radius.segment,
    backgroundColor: colors.signal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  intro: { gap: 10 },
  list: { gap: 10 },
  card: { overflow: 'hidden' },
});
