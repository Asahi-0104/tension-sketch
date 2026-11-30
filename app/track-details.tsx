// Track details (Figma frame 02, specification section 12.2).
// The fields start with the track's own values. Editing changes labels only:
// the audio, the tension data, the move texts and the glossary keep the real values.

import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppBar } from '@/components/AppBar';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ChordChip } from '@/components/ChordChip';
import { KeyDropdown } from '@/components/KeyDropdown';
import { Screen } from '@/components/Screen';
import { TempoStepper } from '@/components/TempoStepper';
import { TrackRow } from '@/components/TrackRow';
import { TRACKS } from '@/data/catalogue';
import { chordsOfKey, keyOptions } from '@/engine/music';
import { useGo } from '@/navigation/useGo';
import { useLabels, useTrack } from '@/state/hooks';
import { TEMPO_MAX, TEMPO_MIN, useSession } from '@/state/store';
import { colors } from '@/theme';

/** The key options: the four keys in Figma, plus the key of any built-in track that is missing. */
const KEY_OPTIONS = keyOptions(TRACKS.map((track) => track.key));

export default function TrackDetailsScreen() {
  const router = useRouter();
  const nav = useGo();
  const track = useTrack();
  const labels = useLabels();
  const setKeyLabel = useSession((state) => state.setKeyLabel);
  const setTempoLabel = useSession((state) => state.setTempoLabel);
  const setChordLabel = useSession((state) => state.setChordLabel);

  // The six chords of the track's real key (section 19, default 14).
  const chordOptions = chordsOfKey(track.key);

  const startSketching = () => {
    // Close this screen and open the Sketch tab for the chosen track.
    router.dismissTo('/');
    router.navigate('/sketch');
  };

  return (
    <Screen
      testID="screen-track-details"
      appBar={<AppBar title="Track details" onBack={() => nav.back()} />}
      footer={
        <>
          <Button label="Start sketching" onPress={startSketching} testID="start-sketching" />
          <Button label="Choose a different track" kind="quiet" onPress={() => nav.back()} testID="choose-different" />
        </>
      }
    >
      <Card>
        <TrackRow
          name={track.name}
          details={`Built-in loop, ${track.bars} bars, ${Math.round(track.durationSec)} seconds`}
          iconColor={colors.signalStrong}
        />
      </Card>

      <AppText variant="displayM" accessibilityRole="header">
        Check the details
      </AppText>

      <View style={styles.columns}>
        <View style={styles.field}>
          <AppText variant="smallStrong" color={colors.ink2}>
            Key
          </AppText>
          <KeyDropdown value={labels.key} options={KEY_OPTIONS} onChange={setKeyLabel} />
        </View>
        <View style={styles.field}>
          <AppText variant="smallStrong" color={colors.ink2}>
            Tempo
          </AppText>
          <TempoStepper value={labels.bpm} min={TEMPO_MIN} max={TEMPO_MAX} onChange={setTempoLabel} />
        </View>
      </View>

      <View style={styles.chords}>
        <AppText variant="smallStrong" color={colors.ink2}>
          Chords
        </AppText>
        <View style={styles.chordRow}>
          {labels.chords.map((chord, index) => (
            <ChordChip
              key={index}
              index={index}
              value={chord}
              options={chordOptions}
              onChange={(next) => setChordLabel(index, next)}
            />
          ))}
          <AppText variant="small" color={colors.ink3}>
            every 4 bars
          </AppText>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  columns: { flexDirection: 'row', gap: 12 },
  field: { flex: 1, gap: 6 },
  chords: { gap: 6 },
  chordRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
});
