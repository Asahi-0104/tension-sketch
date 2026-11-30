// The three moves, one per screen (Figma frames 12, 13, 14; specification section 12.8):
//   /move/1  Swap the last chord   Chords layer   Dominant (V)
//   /move/2  Hold one low note     Bass layer     Pedal point
//   /move/3  Add a rising sweep    FX layer       Riser
// Each has a Before/After control, a strip of bars 13 to 16 and the drop, sound for
// both versions, and one short reason. All notes and chords come from the track's key.

import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { audio, useAudio, useScreenAudio } from '@/audio';
import { AppBar } from '@/components/AppBar';
import { AppText } from '@/components/AppText';
import { BeforeAfterStrip } from '@/components/BeforeAfterStrip';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { CoachNote } from '@/components/CoachNote';
import { PlayButton } from '@/components/PlayButton';
import { Screen } from '@/components/Screen';
import { Steps } from '@/components/Steps';
import { TermChip } from '@/components/TermChip';
import type { TermId } from '@/data/glossary';
import { moveWording, stripContent } from '@/engine/describe';
import type { MoveId } from '@/engine/types';
import { useGo } from '@/navigation/useGo';
import { useTrack } from '@/state/hooks';
import { useSession } from '@/state/store';
import { colors, layout, radius } from '@/theme';

const PANEL_PADDING = 14;
const OWNER = 'move';
/** The recording of the last four bars without any move. */
const BEFORE = 'last4_before';

interface MoveScreenInfo {
  move: MoveId;
  title: string;
  layerChip: string;
  layerColor: string;
  term: string;
  termId: TermId;
  /** The recording with only this move. */
  after: string;
}

const MOVES: MoveScreenInfo[] = [
  { move: 'chord', title: 'Swap the last chord', layerChip: 'Chords layer', layerColor: colors.layer4, term: 'Dominant (V)', termId: 'dominant', after: 'last4_c' },
  { move: 'bass', title: 'Hold one low note', layerChip: 'Bass layer', layerColor: colors.layer2, term: 'Pedal point', termId: 'pedal-point', after: 'last4_b' },
  { move: 'sweep', title: 'Add a rising sweep', layerChip: 'FX layer', layerColor: colors.layer5, term: 'Riser', termId: 'riser', after: 'last4_s' },
];

export default function MoveScreen() {
  const nav = useGo();
  const window = useWindowDimensions();
  const params = useLocalSearchParams<{ step?: string }>();
  const track = useTrack();
  const zone = useSession((state) => state.selectedZone);

  const step = Number(params.step);
  const info = MOVES[step - 1];
  // After is shown first, as in Figma.
  const [after, setAfter] = useState(true);

  useScreenAudio(track.id, info ? [BEFORE, info.after] : [BEFORE]);
  const snapshot = useAudio();
  const playing = snapshot.playing && snapshot.owner === OWNER;

  // The moves follow a lift. They act on bars 13 to 16, whichever zone was lifted.
  if (!info || zone === null) {
    return <Redirect href="/" />;
  }

  const wording = moveWording(track);
  const line = { chord: wording.chordLine, bass: wording.bassLine, sweep: wording.sweepLine }[info.move];
  const reason = { chord: wording.chordReason, bass: wording.bassReason, sweep: wording.sweepReason }[info.move];
  const stripWidth = window.width - 2 * layout.side - 2 * PANEL_PADDING;

  const togglePlay = () => {
    if (playing) {
      audio.stop();
      return;
    }
    // Both versions start together and only one is heard, so the switch can keep the position.
    audio.playGroup(OWNER, [BEFORE, info.after], after ? info.after : BEFORE);
  };

  const changeVersion = (nextAfter: boolean) => {
    setAfter(nextAfter);
    // While playing, the sound continues from the same position in the other version.
    audio.switchTo(nextAfter ? info.after : BEFORE);
  };

  const last = step === MOVES.length;

  return (
    <Screen
      gap={14}
      testID={`screen-move-${step}`}
      appBar={<AppBar title="3 ways to build tension" onBack={() => nav.back()} />}
      footer={
        <Button
          label={last ? 'See my new build' : 'Next move'}
          onPress={() => nav.go(last ? '/build' : `/move/${step + 1}`)}
          testID="next-move"
        />
      }
    >
      <Steps current="build" />

      <View style={styles.pager}>
        <AppText variant="smallStrong" color={colors.ink2}>
          Move {step} of 3
        </AppText>
        <View style={styles.pages}>
          {MOVES.map((entry, index) => (
            <View key={entry.move} style={[styles.page, index === step - 1 ? styles.pageCurrent : null]} />
          ))}
        </View>
      </View>

      <View style={styles.heading}>
        <AppText variant="displayM" accessibilityRole="header">
          {info.title}
        </AppText>
        <AppText variant="body" color={colors.ink2} testID="move-line">
          {line}
        </AppText>
      </View>

      <View style={styles.tags}>
        <View style={styles.layerChip}>
          <View style={[styles.dot, { backgroundColor: info.layerColor }]} />
          <AppText variant="smallStrong">{info.layerChip}</AppText>
        </View>
        <TermChip term={info.term} onPress={() => nav.go(`/glossary?term=${info.termId}`)} testID="term-chip" />
      </View>

      <Card kind="panel" style={styles.panel}>
        <BeforeAfterStrip move={info.move} after={after} onChange={changeVersion} content={stripContent(track)} width={stripWidth} />
        <View style={styles.playRow}>
          <PlayButton playing={playing} onPress={togglePlay} label="Hear the last 4 bars" testID="move-play" />
          <AppText variant="small" color={colors.ink2} style={styles.playText}>
            Hear the last 4 bars
          </AppText>
        </View>
      </Card>

      <CoachNote title="Why it builds tension" text={reason} textColor={colors.ink2} testID="move-reason" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  pager: { height: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pages: { flexDirection: 'row', gap: 4 },
  page: { width: 18, height: 4, borderRadius: radius.bar, backgroundColor: colors.line },
  pageCurrent: { backgroundColor: colors.signalStrong },
  heading: { gap: 6 },
  tags: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  layerChip: {
    height: 30,
    borderRadius: radius.pill,
    backgroundColor: colors.bgRaised,
    paddingLeft: 10,
    paddingRight: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  panel: { padding: PANEL_PADDING, gap: 12 },
  playRow: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 12 },
  playText: { flex: 1 },
});
