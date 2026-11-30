// Compare (Figma frames 05, 06, 18, 22, 24; specification sections 12.4 and 12.5).
// "My track": the track's four layers with the drawn curve on top and every gap shaded.
// "Famous track": how the vocal break of "Levels" builds, with the same curve on top.
//
// The three results (section 9.4):
//   gap      the button opens Lift for the selected zone
//   above    the track is above the curve in every bar: "Redraw my curve"
//   matches  the track already follows the curve: "Draw a bolder curve"

import { Redirect } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

import { audio, useAudio, useScreenAudio } from '@/audio';
import { usePlayhead } from '@/audio/usePlayhead';
import { AppBar } from '@/components/AppBar';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ChartLegend, type LegendItem } from '@/components/chart/ChartLegend';
import { CoachNote } from '@/components/CoachNote';
import { LEVELS_TITLE, LevelsCaptions, LevelsChart } from '@/components/LevelsChart';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { Steps } from '@/components/Steps';
import { TensionChart } from '@/components/TensionChart';
import { Playhead, Transport } from '@/components/Transport';
import { coachNote, compareButtonLabel } from '@/engine/describe';
import { sameZone } from '@/engine/gaps';
import { chartGeometry } from '@/engine/geometry';
import { layerSeries } from '@/engine/score';
import { NO_MOVES, type Zone } from '@/engine/types';
import { useGo } from '@/navigation/useGo';
import { useAnalysis, useTrack } from '@/state/hooks';
import { useSession } from '@/state/store';
import { colors, layout } from '@/theme';

const PANEL_PADDING = 14;
/** The name under which this screen's play button owns the sound. */
const OWNER = 'compare';

export default function CompareScreen() {
  const nav = useGo();
  const window = useWindowDimensions();
  const track = useTrack();
  const analysis = useAnalysis();
  const selectedZone = useSession((state) => state.selectedZone);
  const selectZone = useSession((state) => state.selectZone);
  const [tab, setTab] = useState<0 | 1>(0);

  // Sound: the full loop, from the playhead.
  useScreenAudio(track.id, ['full']);
  const snapshot = useAudio();
  const playing = snapshot.playing && snapshot.owner === OWNER;
  const held = useSharedValue(false);
  const position = usePlayhead({ owner: OWNER, held });
  const wholeLoop = useMemo(() => ({ startSec: 0, endSec: track.durationSec }), [track.durationSec]);

  const chartWidth = window.width - 2 * layout.side - 2 * PANEL_PADDING;
  const g = useMemo(() => chartGeometry('compare', chartWidth), [chartWidth]);
  // Compare shows the track as it is: the four layers, no moves.
  const layers = useMemo(() => layerSeries(track, NO_MOVES).filter((layer) => layer.id !== 'fx'), [track]);

  // Without a complete curve there is nothing to compare: go back to the Sketch screen.
  if (analysis.curve === null || analysis.result === null) {
    return <Redirect href="/sketch" />;
  }
  const { curve, zones, result } = analysis;
  const zone = selectedZone ?? analysis.primary;

  const togglePlay = () => {
    if (playing) {
      audio.pause();
      return;
    }
    // At the very end, play starts again from the beginning.
    const from = position.value >= track.durationSec - 0.05 ? 0 : position.value;
    audio.play(OWNER, 'full', { range: wholeLoop, fromSec: from });
  };

  const onSeek = (seconds: number) => {
    if (playing) audio.seek(seconds);
  };

  const openLift = () => {
    if (zone) nav.go('/lift');
  };

  // Tapping the selected gap does the same as the primary button. Tapping another gap selects it.
  const onZonePress = (pressed: Zone) => {
    if (sameZone(pressed, zone)) openLift();
    else selectZone(pressed);
  };

  const changeTab = (next: 0 | 1) => {
    // There is no playback on the Famous track tab.
    if (next === 1) audio.pause();
    setTab(next);
  };

  const legend: LegendItem[] = [{ kind: 'curve', label: 'Your curve' }];
  if (result === 'gap') legend.push({ kind: 'area', label: 'Missing tension', color: colors.signal, opacity: 0.25 });

  let button = { label: 'Redraw my curve', onPress: () => nav.back(), testID: 'redraw-button' };
  if (result === 'matches') button = { label: 'Draw a bolder curve', onPress: () => nav.back(), testID: 'bolder-button' };
  if (result === 'gap' && zone) button = { label: compareButtonLabel(zone), onPress: openLift, testID: 'lift-button' };

  return (
    <Screen
      insideTabs
      gap={14}
      testID="screen-compare"
      appBar={<AppBar title={track.name} onBack={() => nav.back()} />}
      footer={<Button label={button.label} onPress={button.onPress} testID={button.testID} />}
    >
      <Steps current="compare" />
      <Segmented labels={['My track', 'Famous track']} active={tab} onChange={changeTab} testID="compare-tabs" />

      {tab === 0 ? (
        <>
          <AppText variant="displayM" accessibilityRole="header">
            How your track builds
          </AppText>
          <Card kind="panel" style={styles.panel}>
            <ChartLegend items={legend} />
            <TensionChart
              width={chartWidth}
              layers={layers}
              curve={curve}
              zones={zones}
              selectedZone={result === 'gap' ? zone : null}
              onZonePress={onZonePress}
              testID="tension-chart"
            >
              <Playhead g={g} position={position} bpm={track.bpm} playing={playing} />
            </TensionChart>
            <Transport
              playing={playing}
              onToggle={togglePlay}
              position={position}
              held={held}
              durationSec={track.durationSec}
              onSeek={onSeek}
            />
          </Card>
          <CoachNote
            text={coachNote(result, zone, track)}
            icon={result === 'matches' ? 'check' : 'bulb'}
            testID="coach-note"
          />
        </>
      ) : (
        <>
          <AppText variant="displayM" accessibilityRole="header">
            How Levels builds
          </AppText>
          <Card kind="panel" style={styles.panel}>
            <View style={styles.levelsHeader}>
              <AppText variant="smallStrong" numberOfLines={1}>
                {LEVELS_TITLE}
              </AppText>
              <ChartLegend items={[{ kind: 'curve', label: 'Your curve' }]} />
            </View>
            <LevelsChart width={chartWidth} curve={curve} />
          </Card>
          <LevelsCaptions />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  panel: { padding: PANEL_PADDING, gap: 10 },
  levelsHeader: { height: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
