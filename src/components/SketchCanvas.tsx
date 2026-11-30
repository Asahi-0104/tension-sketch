// The sketch canvas (Figma frames 03, 04, 17, 21, 23; specification sections 9.2 and 12.3).
// One finger draws the tension curve across 16 bars.
//
// How the line follows the finger without lag (requirement 4):
// - The gesture callbacks are worklets. They run on the UI thread, not in React.
// - They write the 64 curve samples into a shared value (`live`).
// - The SVG path reads that shared value through animated props, so each touch
//   event redraws the line without a React render.
// - Only when the finger lifts is the finished curve handed to the store (`onCommit`).

import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { sketchCurvePath } from '@/engine/chartPaths';
import { RELEASE_LEVEL, SAMPLES } from '@/engine/constants';
import { finishStroke, hasInk, startStroke, strokeStep, type StrokeState } from '@/engine/curve';
import type { CurveDescription } from '@/engine/describe';
import { barCentreX, chartGeometry, valueToY, xToRawSamplePos, yToValue } from '@/engine/geometry';
import type { BarValues, Samples } from '@/engine/types';
import { colors } from '@/theme';

import { AppText } from './AppText';
import { AxisLabels, AxisLines, GridLines, LABEL_HEIGHT } from './chart/ChartParts';

const AnimatedPath = Animated.createAnimatedComponent(Path);

export type SketchTool = 'pen' | 'eraser';

interface SketchCanvasProps {
  /** Width of the canvas in points. The height follows from it. */
  width: number;
  /** The stored curve of the current track. */
  samples: Samples;
  tool: SketchTool;
  /** Called when the finger lifts, with the curve after the stroke. */
  onCommit: (samples: Samples) => void;
  /** Called when a stroke starts and ends, so the screen can stop scrolling meanwhile. */
  onDrawingChange?: (drawing: boolean) => void;
  /** The label and the peak dots of the stored curve, or null when it is not complete. */
  description: CurveDescription | null;
  /** The bar values of the stored curve, for placing the dots and the label. */
  bars: BarValues;
  /** Dev checks only: called with the samples on every touch move, to print the 16 values live. */
  onLiveSamples?: (samples: Samples) => void;
}

// The soft glow under the line. Figma blurs a 9 px stroke at 30%. Three wide,
// faint strokes on top of each other give the same soft edge without a blur filter.
const GLOW = [
  { width: 17, opacity: 0.05 },
  { width: 12, opacity: 0.08 },
  { width: 7, opacity: 0.1 },
];

/** A rough width of a label in the small chart text, to keep it inside the canvas. */
function estimateLabelWidth(text: string): number {
  return text.length * 5.3;
}

export function SketchCanvas({ width, samples, tool, onCommit, onDrawingChange, description, bars, onLiveSamples }: SketchCanvasProps) {
  const g = useMemo(() => chartGeometry('sketch', width), [width]);

  // The samples as they are right now, also in the middle of a stroke.
  const live = useSharedValue<Samples>(samples);
  // What the stroke in progress remembers (its previous touch point, and whether it
  // has reached the drop), or null between strokes.
  const stroke = useSharedValue<StrokeState | null>(null);
  const [drawing, setDrawing] = useState(false);

  // When the store changes the curve (Undo, Clear, another track), show that curve.
  useEffect(() => {
    live.set(samples);
  }, [samples, live]);

  const strokeStarted = useCallback(() => {
    setDrawing(true);
    onDrawingChange?.(true);
  }, [onDrawingChange]);

  const strokeEnded = useCallback(
    (finished: Samples) => {
      setDrawing(false);
      onDrawingChange?.(false);
      onCommit(finished);
    },
    [onCommit, onDrawingChange],
  );

  // A touch that changed nothing (a tap in the strip right of the drop line): no new curve, no Undo step.
  const strokeCancelled = useCallback(() => {
    setDrawing(false);
    onDrawingChange?.(false);
  }, [onDrawingChange]);

  const erasing = tool === 'eraser';

  const pan = usePanGesture({
    // Start with the very first movement, with one finger only.
    minDistance: 0,
    maxPointers: 1,
    // Leaving the canvas does not end the stroke. What a touch point outside the bars
    // does is decided by `strokeStep` (src/engine/curve.ts): it draws nothing there,
    // and a pen stroke that has reached the drop is finished.
    shouldCancelWhenOutside: false,
    onBegin: (event) => {
      'worklet';
      const point = { pos: xToRawSamplePos(g, event.x), value: yToValue(g, event.y) };
      const step = strokeStep(live.value, startStroke(), point, erasing);
      live.set(step.samples);
      stroke.set(step.state);
      scheduleOnRN(strokeStarted);
    },
    onUpdate: (event) => {
      'worklet';
      const state = stroke.value;
      if (state === null) return;
      const point = { pos: xToRawSamplePos(g, event.x), value: yToValue(g, event.y) };
      const step = strokeStep(live.value, state, point, erasing);
      live.set(step.samples);
      stroke.set(step.state);
      if (onLiveSamples) scheduleOnRN(onLiveSamples, step.samples);
    },
    onFinalize: () => {
      'worklet';
      const state = stroke.value;
      if (state === null) return;
      stroke.set(null);
      if (!state.drew) {
        scheduleOnRN(strokeCancelled);
        return;
      }
      // A pen stroke that does not reach bar 1 or bar 16 is extended flat to that edge.
      const finished = erasing ? live.value : finishStroke(live.value);
      live.set(finished);
      scheduleOnRN(strokeEnded, finished);
    },
  });

  // The line, recomputed on the UI thread whenever the samples change.
  const path = useDerivedValue(() => {
    const d = sketchCurvePath(live.value, g);
    return d === '' ? 'M0 0' : d;
  });
  const lineProps = useAnimatedProps(() => ({ d: path.value }));

  const empty = !drawing && !hasInk(samples);
  const tailDrawn = samples[SAMPLES - 1] !== null;
  const startY = valueToY(g, 50);
  const startX = barCentreX(g, 1);

  // The peak dots and the label describe the stored curve. They are hidden during a stroke.
  const dots = !drawing && description
    ? description.dotBars
        .filter((bar) => bars[bar - 1] !== null)
        .map((bar) => ({ bar, x: barCentreX(g, bar), y: valueToY(g, bars[bar - 1] as number) }))
    : [];
  const label = !drawing && description && description.label ? description.label : null;
  const labelAnchor = dots.find((dot) => dot.bar === description?.labelBar) ?? dots[0];

  return (
    <GestureDetector gesture={pan}>
      <View
        style={{ width: g.width, height: g.height }}
        testID="sketch-canvas"
        accessibilityLabel="Tension curve canvas. Draw with one finger from left to right."
      >
        <Svg width={g.width} height={g.height}>
          <GridLines g={g} />
          <AxisLines g={g} longTickBars={[1, 5, 9, 13]} />
          {GLOW.map((glow) => (
            <AnimatedPath
              key={glow.width}
              animatedProps={lineProps}
              fill="none"
              stroke={colors.signalStrong}
              strokeOpacity={glow.opacity}
              strokeWidth={glow.width}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
          <AnimatedPath
            animatedProps={lineProps}
            fill="none"
            stroke={colors.signalStrong}
            strokeWidth={3.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {dots.map((dot) => (
            <Circle key={dot.bar} cx={dot.x} cy={dot.y} r={3.75} fill={colors.bgSurface} stroke={colors.signalStrong} strokeWidth={2.5} />
          ))}
        </Svg>

        <AxisLabels g={g} numberedBars={[1, 5, 9, 13]} dropLabel="centre" />

        {/* Empty canvas: where to start, and what to do. */}
        {empty ? (
          <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="sketch-empty">
            <View style={[styles.startRing, { left: startX - 14, top: startY - 14 }]}>
              <View style={styles.startPoint} />
            </View>
            <AppText variant="small" color={colors.ink2} style={[styles.absolute, { left: startX + 22, top: startY - 9 }]}>
              Start here and drag to the drop
            </AppText>
          </View>
        ) : null}

        {label && labelAnchor ? <CurveLabel text={label} anchor={labelAnchor} dropX={g.dropX} /> : null}

        {!drawing && tailDrawn ? (
          <View
            style={[styles.release, { right: g.width - g.dropX + 8, top: valueToY(g, RELEASE_LEVEL) - LABEL_HEIGHT / 2 }]}
            pointerEvents="none"
          >
            <AppText variant="micro" color={colors.ink2}>
              Release
            </AppText>
          </View>
        ) : null}
      </View>
    </GestureDetector>
  );
}

interface CurveLabelProps {
  text: string;
  anchor: { x: number; y: number };
  dropX: number;
}

/**
 * The short phrase near the peak dot, as in Figma: centred above the dot, or, when
 * the dot is close to the drop line, above and to the left of it. It stays inside the canvas.
 */
function CurveLabel({ text, anchor, dropX }: CurveLabelProps) {
  const estimated = estimateLabelWidth(text);
  const nearDrop = anchor.x + estimated / 2 > dropX - 8;
  const nearLeft = anchor.x - estimated / 2 < 0;
  const top = Math.max(0, anchor.y - (nearDrop ? 8 : 9) - LABEL_HEIGHT);
  if (nearDrop) {
    // Right edge 10 px left of the dot centre.
    return (
      <View style={[styles.absolute, styles.labelRight, { left: 0, width: Math.max(0, anchor.x - 10), top }]} pointerEvents="none">
        <AppText variant="micro" numberOfLines={1} testID="curve-label">
          {text}
        </AppText>
      </View>
    );
  }
  if (nearLeft) {
    return (
      <AppText variant="micro" numberOfLines={1} style={[styles.absolute, { left: 0, top }]} testID="curve-label">
        {text}
      </AppText>
    );
  }
  return (
    <View style={[styles.absolute, styles.labelCentre, { left: anchor.x - 150, width: 300, top }]} pointerEvents="none">
      <AppText variant="micro" numberOfLines={1} testID="curve-label">
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  absolute: { position: 'absolute' },
  startRing: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.signal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startPoint: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.signalStrong },
  labelRight: { alignItems: 'flex-end' },
  labelCentre: { alignItems: 'center' },
  release: { position: 'absolute' },
});
