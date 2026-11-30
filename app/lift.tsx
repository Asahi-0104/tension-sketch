// Lift (Figma frames 07, 08, 19, 20; specification sections 9.5 and 12.6).
// The user drags the top of the track up to their curve inside the selected gap zone.
// A score card shows where the track is now and where the curve wants it.
//
// The zone comes from the store. It can be any run of bars (section 5.2).
// After the lift a sheet names what could fill the gap:
//   - a zone that includes bar 16: "3 ways to fill it: chords, bass or FX";
//   - any other zone: "2 ways to fill it: hi-hats or melody" (Figma frame 20).
// Both continue with "Hear the difference first" to Listen, the three moves and Build.
// (The specification first ended the second case with "Done". The team changed that
// after its first test on the iPhone: see decision A6 in docs/DECISIONS_TO_CONFIRM.md.)

import { Redirect, Stack } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

import { audio, useAudio, useScreenAudio } from '@/audio';
import { zoneRange } from '@/audio/timing';
import { AppBar } from '@/components/AppBar';
import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ChartLegend } from '@/components/chart/ChartLegend';
import { LiftControl } from '@/components/LiftControl';
import { PlayButton } from '@/components/PlayButton';
import { ScoreCard } from '@/components/ScoreCard';
import { Screen } from '@/components/Screen';
import { Steps } from '@/components/Steps';
import { TensionChart } from '@/components/TensionChart';
import { hearZoneLabel, liftTitle, scoreTitle } from '@/engine/describe';
import { zoneIncludesLastBar } from '@/engine/gaps';
import { chartGeometry } from '@/engine/geometry';
import { layerSeries, toScore } from '@/engine/score';
import { NO_MOVES } from '@/engine/types';
import { useGo } from '@/navigation/useGo';
import { useAnalysis, useTrack } from '@/state/hooks';
import { useSession } from '@/state/store';
import { colors, layout } from '@/theme';

const PANEL_PADDING = 14;
const OWNER = 'lift';

export default function LiftScreen() {
  const nav = useGo();
  const window = useWindowDimensions();
  const track = useTrack();
  const analysis = useAnalysis();
  const zone = useSession((state) => state.selectedZone);
  const liftProgress = useSession((state) => state.liftProgress);
  const setLiftProgress = useSession((state) => state.setLiftProgress);

  // The progress while the finger moves. The store gets the value when the finger lifts.
  const progress = useSharedValue(liftProgress);
  const [dragging, setDragging] = useState(false);
  const complete = liftProgress >= 1;

  // Sound: the bars of the zone, from the full loop, as they are now.
  useScreenAudio(track.id, ['full']);
  const snapshot = useAudio();
  const playing = snapshot.playing && snapshot.owner === OWNER;
  const range = useMemo(() => (zone ? zoneRange(zone, track.bpm) : null), [zone, track.bpm]);
  useEffect(() => {
    // Wait at the start of the zone, so that the first tap on play is heard at once.
    if (range) audio.cue('full', range.startSec);
  }, [range]);

  // When the lift completes, the play row is replaced by the sheet. A sound that was
  // started before that moment is stopped: its Pause button is no longer on the screen.
  useEffect(() => {
    if (complete) audio.stop();
  }, [complete]);

  const chartWidth = window.width - 2 * layout.side - 2 * PANEL_PADDING;
  const g = useMemo(() => chartGeometry('compare', chartWidth), [chartWidth]);
  const layers = useMemo(() => layerSeries(track, NO_MOVES).filter((layer) => layer.id !== 'fx'), [track]);

  // Without a curve and a zone there is nothing to lift.
  if (analysis.curve === null || zone === null || range === null) {
    return <Redirect href="/" />;
  }
  const { curve, totals, zones } = analysis;

  // Decides only the wording of the tip. The way on is the same for every zone.
  const leadsToMoves = zoneIncludesLastBar(zone);
  // The score is shown for the last bar of the zone.
  const now = toScore(totals[zone.end - 1]);
  const target = curve[zone.end - 1];

  const togglePlay = () => {
    if (playing) audio.stop();
    else audio.play(OWNER, 'full', { range });
  };

  return (
    <Screen
      gap={14}
      scrollEnabled={!dragging}
      testID="screen-lift"
      appBar={<AppBar title={liftTitle(zone)} onBack={() => nav.back()} />}
      bottom={
        complete ? (
          <BottomSheet
            text={leadsToMoves ? '3 ways to fill it: chords, bass or FX' : '2 ways to fill it: hi-hats or melody'}
            testID="lift-sheet"
          >
            {/* Every lifted gap leads on, as Figma frame 20 shows (the team's answer to decision A6).
                The three moves act on the last four bars whichever gap was lifted. */}
            <Button label="Hear the difference first" onPress={() => nav.go('/listen')} testID="hear-difference" />
          </BottomSheet>
        ) : null
      }
    >
      {/* A drag near the left edge must move the handle, not swipe the screen away. */}
      <Stack.Screen options={{ gestureEnabled: false }} />
      <Steps current="build" />

      <View style={styles.heading}>
        <AppText variant="displayM" accessibilityRole="header" testID="lift-heading">
          {complete ? 'Now add sound' : 'Close the gap'}
        </AppText>
        <AppText variant="small" color={colors.ink2} testID="lift-subheading">
          {complete
            ? `This space is still empty. ${leadsToMoves ? 'Three' : 'Two'} moves can fill it.`
            : 'Drag the top of your build up to your curve.'}
        </AppText>
      </View>

      <Card kind="panel" style={styles.panel}>
        <ChartLegend
          items={[
            { kind: 'curve', label: 'Your curve' },
            complete
              ? { kind: 'area', label: 'Tension to add', color: colors.signal, opacity: 0.5 }
              : { kind: 'area', label: 'Missing tension', color: colors.signal, opacity: 0.25 },
          ]}
        />
        <TensionChart
          width={chartWidth}
          layers={layers}
          curve={curve}
          zones={zones}
          selectedZone={zone}
          liftProgress={progress}
          testID="lift-chart"
        >
          <LiftControl
            // A new zone starts a new lift: the key makes the control start fresh.
            key={`${zone.start}-${zone.end}`}
            g={g}
            zone={zone}
            totals={totals}
            curve={curve}
            progress={progress}
            initialProgress={liftProgress}
            onRelease={setLiftProgress}
            onDraggingChange={setDragging}
          />
        </TensionChart>
      </Card>

      <ScoreCard
        title={scoreTitle(zone)}
        now={now}
        target={target}
        progress={progress}
        onInfo={() => nav.go('/glossary?term=tension-score')}
      />

      {complete ? null : (
        <View style={styles.playRow}>
          <PlayButton playing={playing} onPress={togglePlay} label={hearZoneLabel(zone)} testID="lift-play" />
          <AppText variant="small" color={colors.ink2} style={styles.playText} testID="lift-play-label">
            {hearZoneLabel(zone)}
          </AppText>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 6 },
  panel: { padding: PANEL_PADDING, gap: 10 },
  playRow: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 12 },
  playText: { flex: 1 },
});
