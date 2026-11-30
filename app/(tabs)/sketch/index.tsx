// Sketch (Figma frames 03, 04, 17, 21, 23; specification section 12.3).
// The user draws the tension curve they want, across 16 bars, with one finger.

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppBar } from '@/components/AppBar';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { SketchCanvas, type SketchTool } from '@/components/SketchCanvas';
import { Steps } from '@/components/Steps';
import { hasInk } from '@/engine/curve';
import { describeCurve } from '@/engine/describe';
import { useGo } from '@/navigation/useGo';
import { useAnalysis, useLabels, useTrack } from '@/state/hooks';
import { useSession } from '@/state/store';
import { colors, Icon, layout, radius, type IconName } from '@/theme';

/** Padding inside the white canvas panel. */
const PANEL_PADDING = 14;

export default function SketchScreen() {
  const router = useRouter();
  const nav = useGo();
  const window = useWindowDimensions();
  const track = useTrack();
  const labels = useLabels();
  const analysis = useAnalysis();
  const curveState = useSession((state) => state.curves[state.trackId]);
  const commitSamples = useSession((state) => state.commitSamples);
  const undo = useSession((state) => state.undo);
  const clear = useSession((state) => state.clear);

  const [tool, setTool] = useState<SketchTool>('pen');
  // While a stroke is in progress the page must not scroll (requirement 4).
  const [drawing, setDrawing] = useState(false);

  const canvasWidth = window.width - 2 * layout.side - 2 * PANEL_PADDING;
  const complete = analysis.curve !== null;
  const canUndo = curveState.undo.length > 0;
  const canClear = hasInk(curveState.samples);

  return (
    <Screen
      insideTabs
      gap={14}
      scrollEnabled={!drawing}
      testID="screen-sketch"
      appBar={<AppBar title={track.name} onBack={() => router.navigate('/')} />}
      footer={
        <Button
          label="Compare with my track"
          disabled={!complete}
          onPress={() => nav.go('/sketch/compare')}
          testID="compare-button"
        />
      }
    >
      <Steps current="draw" />
      <AppText variant="displayM" accessibilityRole="header">
        Draw your tension curve
      </AppText>

      {/* The facts row shows the labels, which the user may have edited on Track details. */}
      <View style={styles.facts}>
        <Fact label="Key" value={labels.key} />
        <Fact label="Chords" value={labels.chords.join(' ')} />
        <Fact label="Tempo" value={`${labels.bpm} BPM`} />
      </View>

      <Card kind="panel" style={styles.panel}>
        <SketchCanvas
          width={canvasWidth}
          samples={curveState.samples}
          tool={tool}
          onCommit={commitSamples}
          onDrawingChange={setDrawing}
          description={analysis.curve ? describeCurve(analysis.curve) : null}
          bars={analysis.bars}
        />
      </Card>

      <View style={styles.tools}>
        <View style={styles.toolPicker} accessibilityRole="radiogroup">
          <ToolButton icon="sketch" label="Pen" selected={tool === 'pen'} onPress={() => setTool('pen')} testID="tool-pen" />
          <ToolButton icon="eraser" label="Eraser" selected={tool === 'eraser'} onPress={() => setTool('eraser')} testID="tool-eraser" />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Undo"
          aria-disabled={!canUndo}
          disabled={!canUndo}
          onPress={undo}
          style={({ pressed }) => [styles.undo, pressed ? styles.pressed : null, canUndo ? null : styles.disabled]}
          testID="undo"
        >
          <Icon name="undo" size={20} color={colors.ink1} />
        </Pressable>
        <View style={styles.spacer} />
        <Pressable
          accessibilityRole="button"
          aria-disabled={!canClear}
          disabled={!canClear}
          onPress={clear}
          // The text is 38 high. hitSlop makes the touch target 44.
          hitSlop={{ top: 3, bottom: 3, left: 6, right: 6 }}
          style={[styles.clear, canClear ? null : styles.disabled]}
          testID="clear"
        >
          <AppText variant="smallStrong" color={colors.ink2}>
            Clear
          </AppText>
        </Pressable>
      </View>
    </Screen>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <AppText variant="micro" color={colors.ink3}>
        {label}
      </AppText>
      <AppText variant="smallStrong" numberOfLines={1} testID={`fact-${label.toLowerCase()}`}>
        {value}
      </AppText>
    </View>
  );
}

interface ToolButtonProps {
  icon: IconName;
  label: string;
  selected: boolean;
  onPress: () => void;
  testID: string;
}

function ToolButton({ icon, label, selected, onPress, testID }: ToolButtonProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      aria-checked={selected}
      onPress={onPress}
      // The tile is 36 x 36. hitSlop makes the touch target 44.
      hitSlop={4}
      style={[styles.tool, selected ? styles.toolSelected : null]}
      testID={testID}
    >
      <Icon name={icon} size={20} color={selected ? colors.signalStrong : colors.ink2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  facts: { flexDirection: 'row', gap: 8 },
  fact: {
    flex: 1,
    height: 50,
    borderRadius: radius.control,
    backgroundColor: colors.bgSurface,
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 2,
  },
  panel: { padding: PANEL_PADDING },
  tools: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 10 },
  toolPicker: {
    height: 44,
    borderRadius: radius.control,
    backgroundColor: colors.bgRaised,
    padding: 4,
    flexDirection: 'row',
    gap: 4,
  },
  tool: { width: 36, height: 36, borderRadius: radius.segment, alignItems: 'center', justifyContent: 'center' },
  toolSelected: { backgroundColor: colors.bgSurface },
  undo: {
    width: 44,
    height: 44,
    borderRadius: radius.control,
    backgroundColor: colors.bgRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { backgroundColor: colors.line },
  disabled: { opacity: 0.4 },
  spacer: { flex: 1 },
  clear: { paddingVertical: 10, paddingHorizontal: 6 },
});
