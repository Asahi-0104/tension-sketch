// Dev checks (specification, section 14.1). A hidden screen, opened by a long press
// on the logo on the Tracks screen. It is not part of the design and is styled plainly.
// It holds what the approved requirements say "we will show" and that the normal
// flow does not show on its own:
//   1  Hello world
//   2  Hello styles
//   4  the 16 values of a stroke, printed live
//   5  audio timing: tap to sound (both times and their difference), playhead against audio.
//      The Before/After switch time was shown here until 2026-11-30. The team had it
//      removed: with the muted pair a switch is two assignments and the timer read 0 ms.
//   6  the tension data of the current track, in the layout of tools/audio/check.py

import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { audio, useScreenAudio } from '@/audio';
import { allAudioSources } from '@/audio/assets';
import type { TimingLog } from '@/audio/controller';
import { AppBar } from '@/components/AppBar';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { SketchCanvas } from '@/components/SketchCanvas';
import { TRACKS } from '@/data/catalogue';
import { barValues } from '@/engine/curve';
import { tensionTable } from '@/engine/dataTable';
import type { Samples } from '@/engine/types';
import { useGo } from '@/navigation/useGo';
import { useTrack } from '@/state/hooks';
import { useSession } from '@/state/store';
import { colors, layout, monoFont, useScreenInsets } from '@/theme';

function listOrDash(values: number[]): string {
  return values.length === 0 ? 'nothing measured yet' : values.map((value) => `${value} ms`).join(', ');
}

/** A time on the app's clock (milliseconds since it started) as seconds with three decimals. */
function clockSeconds(milliseconds: number): string {
  return (milliseconds / 1000).toFixed(3);
}

export default function DevChecksScreen() {
  const nav = useGo();
  const insets = useScreenInsets();
  const track = useTrack();
  const samples = useSession((state) => state.curves[state.trackId].samples);
  const commitSamples = useSession((state) => state.commitSamples);
  const selectTrack = useSession((state) => state.selectTrack);

  // The 16 values while the finger is still moving. Between strokes the stored curve is shown.
  const [strokeSamples, setStrokeSamples] = useState<Samples | null>(null);
  const [drawing, setDrawing] = useState(false);
  const liveSamples = drawing && strokeSamples ? strokeSamples : samples;
  const onDrawingChange = (now: boolean) => {
    setDrawing(now);
    if (!now) setStrokeSamples(null);
  };

  // Audio timings, read again once a second.
  useScreenAudio(track.id, ['last4_before', 'last4_c']);
  const [timings, setTimings] = useState<TimingLog>(audio.getTimings());
  useEffect(() => {
    const timer = setInterval(() => setTimings(audio.getTimings()), 1000);
    return () => clearInterval(timer);
  }, []);

  const values = barValues(liveSamples);
  const canvasWidth = 322;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]} testID="screen-dev">
      <AppBar title="Dev checks" onBack={() => nav.back()} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        scrollEnabled={!drawing}
      >
        <AppText variant="small" color={colors.ink2}>
          Checks for the approved technical requirements. This screen is not part of the design.
        </AppText>

        <Section title="1. Hello world">
          <Button label="Open Hello world" kind="secondary" onPress={() => nav.go('/dev/hello')} testID="open-hello" />
        </Section>

        <Section title="2. Hello styles">
          <Button label="Open Hello styles" kind="secondary" onPress={() => nav.go('/dev/styles')} testID="open-styles" />
          <Button label="Open components" kind="quiet" onPress={() => nav.go('/dev/components')} testID="open-components" />
        </Section>

        <Section title="4. Sketch values">
          <AppText variant="small" color={colors.ink2}>
            Draw here. The 16 values (one per bar, 0 to 100) update while the finger moves. This is the curve of{' '}
            {track.name}.
          </AppText>
          <Card kind="panel" style={styles.canvasCard}>
            <SketchCanvas
              width={canvasWidth}
              samples={samples}
              tool="pen"
              onCommit={commitSamples}
              onDrawingChange={onDrawingChange}
              onLiveSamples={setStrokeSamples}
              description={null}
              bars={values}
            />
          </Card>
          <AppText style={styles.mono} testID="sketch-values">
            {values.map((value) => (value === null ? '--' : String(value))).join(' ')}
          </AppText>
        </Section>

        <Section title="5. Audio timing">
          <AppText variant="small" color={colors.ink2}>
            Use any play button in the app, then come back. Limits: tap to sound 100 ms, playhead within 100 ms.
          </AppText>
          <AppText variant="small" testID="timing-tap">
            Tap to sound: {listOrDash(timings.tapToSound)}
          </AppText>
          {/* Requirement 5: "measured by logging both times". The two times of each play,
              in seconds on the app's own clock, newest last. */}
          {timings.plays.length > 0 ? (
            <AppText style={styles.mono} testID="timing-plays">
              {timings.plays
                .map((play) => `tap ${clockSeconds(play.tapMs)} s   sound ${clockSeconds(play.soundMs)} s   ${play.soundMs - play.tapMs} ms`)
                .join('\n')}
            </AppText>
          ) : null}
          <AppText variant="small" testID="timing-playhead">
            Playhead against audio: {listOrDash(timings.playheadError)}
          </AppText>
          <AppText variant="small" color={colors.ink2} testID="audio-files">
            Audio files in the app: {allAudioSources().length}
          </AppText>
        </Section>

        <Section title="6. Tension data">
          <AppText variant="small" color={colors.ink2}>
            The same table as `python tools/audio/check.py` prints. Choose a track:
          </AppText>
          <View style={styles.trackButtons}>
            {TRACKS.map((entry) => (
              <Button
                key={entry.id}
                label={entry.name}
                kind={entry.id === track.id ? 'secondary' : 'quiet'}
                onPress={() => selectTrack(entry.id)}
                testID={`dev-track-${entry.id}`}
              />
            ))}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator>
            <AppText style={styles.mono} testID="tension-table">
              {tensionTable(track).join('\n')}
            </AppText>
          </ScrollView>
        </Section>
      </ScrollView>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="title">{title}</AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgBase },
  content: { paddingHorizontal: layout.side, paddingTop: 8, gap: 24 },
  section: { gap: 8 },
  canvasCard: { padding: 14, alignSelf: 'flex-start' },
  mono: { fontFamily: monoFont, fontSize: 11, lineHeight: 16, color: colors.ink1 },
  trackButtons: { gap: 4 },
});
