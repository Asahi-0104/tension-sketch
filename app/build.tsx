// Your new build (Figma frame 15; specification sections 9.6 and 12.9).
// Three switches, one per move. Each switch changes the After line, the mint area,
// the score, the headline and the status together, so the user sees what each move adds.
// The play button plays the prepared recording for the current switches.

import { Redirect, useRouter } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { audio, useAudio, useScreenAudio } from '@/audio';
import { LAST4_RECORDINGS } from '@/audio/assets';
import { AppBar } from '@/components/AppBar';
import { AppText } from '@/components/AppText';
import { BuildChart } from '@/components/BuildChart';
import { Button } from '@/components/Button';
import { Card, Divider } from '@/components/Card';
import { ChartLegend } from '@/components/chart/ChartLegend';
import { PlayButton } from '@/components/PlayButton';
import { SCORE_EXPLANATION } from '@/components/ScoreCard';
import { Screen } from '@/components/Screen';
import { Steps } from '@/components/Steps';
import { Switch } from '@/components/Switch';
import { LAST_BAR } from '@/engine/constants';
import { moveWording, scoreTitle } from '@/engine/describe';
import { buildState, recordingForMoves } from '@/engine/moves';
import { trackTotals } from '@/engine/score';
import { NO_MOVES, type MoveId } from '@/engine/types';
import { useGo } from '@/navigation/useGo';
import { useAnalysis, useTrack } from '@/state/hooks';
import { useSession } from '@/state/store';
import { colors, Icon, layout } from '@/theme';

const PANEL_PADDING = 14;
const OWNER = 'build';

export default function BuildScreen() {
  const router = useRouter();
  const nav = useGo();
  const window = useWindowDimensions();
  const track = useTrack();
  const analysis = useAnalysis();
  const zone = useSession((state) => state.selectedZone);
  const movesOn = useSession((state) => state.movesOn);
  const setMove = useSession((state) => state.setMove);
  const prepareBuild = useSession((state) => state.prepareBuild);

  // Entering Build for the first time after a lift switches all three moves on.
  useEffect(() => {
    prepareBuild();
  }, [prepareBuild]);

  // Sound: all eight versions of the last four bars are ready, so a switch can change the sound at once.
  useScreenAudio(track.id, LAST4_RECORDINGS);
  const snapshot = useAudio();
  const playing = snapshot.playing && snapshot.owner === OWNER;

  const before = useMemo(() => trackTotals(track, NO_MOVES), [track]);
  const after = useMemo(() => trackTotals(track, movesOn), [track, movesOn]);

  // Build follows a lift. Its numbers are those of bar 16, whichever zone was lifted.
  if (analysis.curve === null || zone === null) {
    return <Redirect href="/" />;
  }
  const curve = analysis.curve;
  const state = buildState(track, movesOn, curve[LAST_BAR - 1]);
  const wording = moveWording(track);
  const chartWidth = window.width - 2 * layout.side - 2 * PANEL_PADDING;

  const rows: { move: MoveId; title: string; detail: string; color: string }[] = [
    { move: 'chord', title: 'Swap the last chord', detail: wording.chordDetail, color: colors.layer4 },
    { move: 'bass', title: 'Hold one low note', detail: wording.bassDetail, color: colors.layer2 },
    { move: 'sweep', title: 'Add a rising sweep', detail: wording.sweepDetail, color: colors.layer5 },
  ];

  const togglePlay = () => {
    if (playing) audio.stop();
    else audio.playGroup(OWNER, LAST4_RECORDINGS, recordingForMoves(movesOn));
  };

  const toggleMove = (move: MoveId) => {
    const next = { ...movesOn, [move]: !movesOn[move] };
    setMove(move, next[move]);
    // While playing, the sound continues with the new recording from the same position.
    audio.switchTo(recordingForMoves(next));
  };

  const done = () => {
    // Back to the start: close the whole flow and show the Tracks tab.
    router.dismissAll();
    router.navigate('/');
  };

  return (
    <Screen
      gap={14}
      testID="screen-build"
      appBar={<AppBar title="Your new build" onBack={() => nav.back()} />}
      footer={<Button label="Done" onPress={done} testID="build-done" />}
    >
      <Steps current="build" />

      <View style={styles.heading}>
        <AppText variant="displayM" accessibilityRole="header" testID="build-headline">
          {state.headline}
        </AppText>
        <AppText variant="small" color={colors.ink2} testID="build-supporting">
          {state.supporting}
        </AppText>
      </View>

      <Card kind="panel" style={styles.panel}>
        <ChartLegend
          items={[
            { kind: 'line', label: 'Before', color: colors.ink3, thickness: 2 },
            { kind: 'line', label: 'After', color: colors.ink1, thickness: 3 },
            { kind: 'curve', label: 'Your curve' },
            { kind: 'area', label: 'Added', color: colors.mint, opacity: 0.3 },
          ]}
        />
        <BuildChart width={chartWidth} before={before} after={after} curve={curve} showAdded={state.status !== 'none'} />

        <View style={styles.score}>
          <View style={styles.scoreTop}>
            <AppText variant="micro" color={colors.ink3}>
              {scoreTitle({ start: LAST_BAR, end: LAST_BAR })}
            </AppText>
            {state.matches ? (
              <View style={styles.match}>
                <Icon name="check" size={14} color={colors.mint} />
                <AppText variant="smallStrong" color={colors.mint} testID="build-status">
                  {state.statusText}
                </AppText>
              </View>
            ) : (
              <AppText variant="small" color={colors.ink3} testID="build-status">
                {state.statusText}
              </AppText>
            )}
          </View>
          <View style={styles.scoreRow}>
            <View style={styles.numbers}>
              {/* With no move on there is no "before": the track is as it was. */}
              {state.status === 'none' ? null : (
                <>
                  <View>
                    <AppText variant="displayNum" color={colors.ink3} testID="build-before">
                      {state.before}
                    </AppText>
                    <AppText variant="micro" color={colors.ink3}>
                      before
                    </AppText>
                  </View>
                  <View style={styles.arrow}>
                    <Icon name="arrow-right" size={20} color={colors.ink3} />
                  </View>
                </>
              )}
              <View>
                <AppText variant="displayNum" testID="build-now">
                  {state.now}
                </AppText>
                <AppText variant="micro" color={colors.ink3}>
                  now
                </AppText>
              </View>
            </View>
            <PlayButton playing={playing} onPress={togglePlay} label="Hear the last 4 bars of your new build" testID="build-play" />
          </View>
          {/* Requirement 7: the score always appears with this one-line explanation. */}
          <AppText variant="small" color={colors.ink3} testID="build-explanation">
            {SCORE_EXPLANATION}
          </AppText>
        </View>
      </Card>

      <Card style={styles.moves}>
        {rows.map((row, index) => (
          <View key={row.move}>
            {index > 0 ? <Divider /> : null}
            <Pressable style={styles.moveRow} onPress={() => toggleMove(row.move)} testID={`move-row-${row.move}`}>
              <View style={[styles.dot, { backgroundColor: row.color }]} />
              <View style={styles.moveText}>
                <AppText variant="bodyStrong" color={movesOn[row.move] ? colors.ink1 : colors.ink2} numberOfLines={1}>
                  {row.title}
                </AppText>
                <AppText variant="small" color={colors.ink2} numberOfLines={1}>
                  {row.detail}
                </AppText>
              </View>
              <Switch value={movesOn[row.move]} onChange={() => toggleMove(row.move)} label={row.title} testID={`switch-${row.move}`} />
            </Pressable>
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 6 },
  panel: { padding: PANEL_PADDING, gap: 10 },
  score: { gap: 4 },
  scoreTop: { minHeight: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  match: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  numbers: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  arrow: { paddingTop: 7 },
  moves: { overflow: 'hidden' },
  moveRow: { minHeight: 59, paddingHorizontal: 14, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 12 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  moveText: { flex: 1, gap: 1 },
});
