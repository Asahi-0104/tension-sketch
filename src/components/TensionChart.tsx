// The tension chart of the Compare and Lift screens (requirement 3, Figma frames 05, 07, 18, 22, 24):
//   - the track's layers as a stacked area (hi-hats, bass, melody, chords, bottom to top),
//   - the user's curve as a dashed coral line, with its tail after the drop,
//   - every gap between the two shaded in coral,
//   - a pale band and a tag on the selected zone,
//   - bar numbers, "More tension", and the dashed drop line.
// Drawn with react-native-svg from arrays of 16 values on a scale from 0 to 100.
//
// Nothing here assumes bars 13 to 16: zones are parameters.

import { useMemo, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';

import { areaUnder, bandPath, userCurvePath } from '@/engine/chartPaths';
import { BUILDER_MIN_RISE } from '@/engine/constants';
import { zoneTag } from '@/engine/describe';
import { sameZone } from '@/engine/gaps';
import { barCentreX, barStartX, chartGeometry, valueToY, type ChartGeometry } from '@/engine/geometry';
import { liftedTotals } from '@/engine/lift';
import { stackSeries, type LayerSeries } from '@/engine/score';
import type { ChartLayerId, Zone } from '@/engine/types';
import { colors, layerColors, radius } from '@/theme';

import { AppText } from './AppText';
import { AxisLabels, AxisLines, GridLines, LABEL_HEIGHT } from './chart/ChartParts';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const LAYER_NAMES: Record<ChartLayerId, string> = {
  hihats: 'Hi-hats',
  bass: 'Bass',
  melody: 'Melody',
  chords: 'Chords',
  fx: 'FX',
};

/** Opacity of the coral gap, and of the part that has been lifted (Appendix D). */
const GAP_OPACITY = 0.22;
const LIFTED_OPACITY = 0.5;

interface TensionChartProps {
  width: number;
  /** The layers, bottom to top. */
  layers: LayerSeries[];
  /** The 16 values of the user's curve. */
  curve: number[];
  /** Every gap zone. All of them are shaded. */
  zones: Zone[];
  /** The zone with the pale band and the tag. */
  selectedZone: Zone | null;
  /** Called when a shaded gap is tapped. */
  onZonePress?: (zone: Zone) => void;
  /** Lift screen only: how far the selected zone is lifted, 0 to 1, updated while the finger moves. */
  liftProgress?: SharedValue<number>;
  /** Extra drawing on top of the chart, such as the playhead or the Lift handle. */
  children?: ReactNode;
  testID?: string;
}

export function TensionChart({ width, layers, curve, zones, selectedZone, onZonePress, liftProgress, children, testID }: TensionChartProps) {
  const g = useMemo(() => chartGeometry('compare', width), [width]);

  // The top edge of each layer: the running sum of the layers below it and itself.
  const stack = useMemo(
    () => stackSeries(layers).map((band) => ({ id: band.layer.id, values: band.layer.values, bottom: band.bottom, top: band.top })),
    [layers],
  );
  const totals = stack.length > 0 ? stack[stack.length - 1].top : new Array<number>(16).fill(0);

  const lifting = liftProgress !== undefined && selectedZone !== null;
  // Zones drawn with the plain 22% shading. On the Lift screen the selected zone is drawn separately.
  const plainZones = lifting ? zones.filter((zone) => !sameZone(zone, selectedZone)) : zones;

  return (
    <View style={{ width: g.width, height: g.height }} testID={testID}>
      <Svg width={g.width} height={g.height}>
        <Defs>
          <ClipPath id="plain-zones">
            {plainZones.map((zone) => (
              <Rect key={zone.start} {...zoneRect(g, zone)} />
            ))}
          </ClipPath>
          {selectedZone ? (
            <ClipPath id="lift-zone">
              <Rect {...zoneRect(g, selectedZone)} />
            </ClipPath>
          ) : null}
        </Defs>

        {/* 1. The pale band behind the selected zone. */}
        {selectedZone ? (
          <Rect
            x={barStartX(g, selectedZone.start)}
            y={g.plotTop - 6}
            width={(selectedZone.end - selectedZone.start + 1) * g.barWidth}
            height={g.plotHeight + 6}
            rx={radius.tag}
            fill={colors.ink1}
            fillOpacity={0.07}
          />
        ) : null}

        <GridLines g={g} />

        {/* 2. The gaps. The shape runs from the curve down to the baseline, cut at the zone edges.
               The layers are drawn over it, so only the part above the track stays visible. */}
        {plainZones.length > 0 ? (
          <Path d={areaUnder(curve, g)} fill={colors.signal} fillOpacity={GAP_OPACITY} clipPath="url(#plain-zones)" />
        ) : null}
        {lifting ? (
          <LiftShading g={g} totals={totals} curve={curve} zone={selectedZone} progress={liftProgress} />
        ) : null}

        {/* 3. The layers, bottom to top. */}
        {stack.map((band) => (
          <Path key={band.id} d={bandPath(band.top, band.bottom, g)} fill={layerColors[band.id]} />
        ))}

        {/* 4. The user's curve, dashed, with its tail after the drop. */}
        <Path
          d={userCurvePath(curve, g)}
          fill="none"
          stroke={colors.signalStrong}
          strokeWidth={2}
          strokeDasharray={[5, 5]}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <AxisLines g={g} longTickBars={[1, 5, 9, 13]} />
      </Svg>

      <AxisLabels g={g} numberedBars={[1, 5, 9, 13]} dropLabel="right" />

      {selectedZone ? <ZoneTag g={g} zone={selectedZone} /> : null}

      {stack.map((band) => (
        <LayerLabel key={band.id} g={g} name={LAYER_NAMES[band.id]} values={band.values} bottom={band.bottom} />
      ))}

      {/* Tap targets over the gaps: at least 44 wide, over the whole plot height. */}
      {onZonePress
        ? zones.map((zone) => {
            const zoneWidth = (zone.end - zone.start + 1) * g.barWidth;
            const extra = Math.max(0, (44 - zoneWidth) / 2);
            return (
              <Pressable
                key={zone.start}
                accessibilityRole="button"
                accessibilityLabel={`Gap in ${zoneTag(zone)}`}
                onPress={() => onZonePress(zone)}
                hitSlop={{ left: extra, right: extra }}
                style={[styles.absolute, { left: barStartX(g, zone.start), width: zoneWidth, top: g.plotTop, height: g.plotHeight }]}
                testID={`gap-${zone.start}-${zone.end}`}
              />
            );
          })
        : null}

      {children}
    </View>
  );
}

function zoneRect(g: ChartGeometry, zone: Zone) {
  return {
    x: barStartX(g, zone.start),
    y: 0,
    width: (zone.end - zone.start + 1) * g.barWidth,
    height: g.baselineY,
  };
}

interface LiftShadingProps {
  g: ChartGeometry;
  totals: number[];
  curve: number[];
  zone: Zone;
  progress: SharedValue<number>;
}

/**
 * The gap of the zone that is being lifted. The lifted part grows from the track
 * upward at 50%; the rest of the gap, up to the curve, stays at 22%.
 * Both shapes are recomputed on the UI thread while the finger moves.
 */
function LiftShading({ g, totals, curve, zone, progress }: LiftShadingProps) {
  const liftedProps = useAnimatedProps(() => {
    const lifted = liftedTotals(totals, curve, zone, progress.value);
    return { d: areaUnder(lifted, g) };
  });
  const remainingProps = useAnimatedProps(() => {
    const lifted = liftedTotals(totals, curve, zone, progress.value);
    return { d: bandPath(curve, lifted, g) };
  });
  return (
    <G clipPath="url(#lift-zone)">
      <AnimatedPath animatedProps={remainingProps} fill={colors.signal} fillOpacity={GAP_OPACITY} />
      <AnimatedPath animatedProps={liftedProps} fill={colors.signal} fillOpacity={LIFTED_OPACITY} />
    </G>
  );
}

/** A rough width of a string in the small chart text. */
function estimateWidth(text: string): number {
  return text.length * 5.3;
}

/**
 * The tag of the selected zone, for example "Last 4 bars". It sits above the band,
 * centred on it. Where it would run into "More tension" it sits inside the band instead,
 * as on Figma frame 18.
 */
function ZoneTag({ g, zone }: { g: ChartGeometry; zone: Zone }) {
  const text = zoneTag(zone);
  const centre = (barStartX(g, zone.start) + barStartX(g, zone.end + 1)) / 2;
  const left = centre - estimateWidth(text) / 2;
  const moreTensionEnds = 85 + 6;
  const inside = left < moreTensionEnds;
  const top = inside ? g.plotTop - 6 + 3 : 2;
  return (
    <View style={[styles.absolute, styles.centred, { left: centre - 100, width: 200, top }]} pointerEvents="none">
      <AppText variant="micro" color={colors.ink3} numberOfLines={1} testID="zone-tag">
        {text}
      </AppText>
    </View>
  );
}

interface LayerLabelProps {
  g: ChartGeometry;
  name: string;
  values: number[];
  bottom: number[];
}

/**
 * The name of a layer, written on its band. It sits at the left, in the middle of
 * the band at bar 2. A layer that starts thin and builds gets its name where the
 * band has reached (nearly) its full height, as "Hi-hats" does in Figma.
 */
function LayerLabel({ g, name, values, bottom }: LayerLabelProps) {
  const highest = Math.max(...values);
  if (highest <= 0) return null;
  // A layer that builds (the same rule as the coach note uses) is thin at the left,
  // so its name goes where the band has reached nine tenths of its full height.
  const builds = values[values.length - 1] - values[0] >= BUILDER_MIN_RISE;
  let bar = builds ? values.findIndex((value) => value >= 0.9 * highest) + 1 : 2;
  const atLeft = bar <= 2;
  if (atLeft) bar = 2;
  const index = bar - 1;
  const middle = valueToY(g, bottom[index] + values[index] / 2);
  const left = atLeft ? 8 : barCentreX(g, bar) - 11;
  return (
    <AppText variant="micro" numberOfLines={1} style={[styles.absolute, { left, top: middle - LABEL_HEIGHT / 2 }]} pointerEvents="none">
      {name}
    </AppText>
  );
}

const styles = StyleSheet.create({
  absolute: { position: 'absolute' },
  centred: { alignItems: 'center' },
});
