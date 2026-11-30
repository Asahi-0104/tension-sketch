// The "Famous track" chart (Figma frame 06, specification section 12.5):
// how the vocal break of "Levels" by Avicii builds, as five stacked bands, with the
// user's dashed curve on top and three numbered markers.
// The values were marked up by hand by the team. The app only draws them.

import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';

import levels from '@/data/famous/levels.json';
import { bandPath, userCurvePath } from '@/engine/chartPaths';
import { barCentreX, chartGeometry, valueToY } from '@/engine/geometry';
import { stackSeries } from '@/engine/score';
import { colors } from '@/theme';

import { AppText } from './AppText';
import { AxisLabels, GridLines, LABEL_HEIGHT } from './chart/ChartParts';

/** The five bands use the five layer colours, bottom to top. */
const BAND_COLORS = [colors.layer1, colors.layer2, colors.layer3, colors.layer4, colors.layer5];

interface LevelsChartProps {
  width: number;
  /** The 16 values of the user's curve. */
  curve: number[];
}

export function LevelsChart({ width, curve }: LevelsChartProps) {
  const g = useMemo(() => chartGeometry('levels', width), [width]);

  // The top edge of each band: the running sum of the bands below it and itself.
  const stack = useMemo(
    () => stackSeries(levels.bands).map((band) => ({ ...band.layer, bottom: band.bottom, top: band.top })),
    [],
  );

  return (
    <View style={{ width: g.width, height: g.height }} testID="levels-chart">
      <Svg width={g.width} height={g.height}>
        <GridLines g={g} />
        {stack.map((band, index) => (
          <Path key={band.id} d={bandPath(band.top, band.bottom, g)} fill={BAND_COLORS[index]} />
        ))}
        <Path
          d={userCurvePath(curve, g)}
          fill="none"
          stroke={colors.signalStrong}
          strokeWidth={2}
          strokeDasharray={[5, 5]}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* This chart has a baseline and a drop line, but no ticks and no bar numbers. */}
        <Line x1={0} x2={g.width} y1={g.baselineY} y2={g.baselineY} stroke={colors.ink3} strokeWidth={1} strokeOpacity={0.7} strokeLinecap="round" />
        <Line
          x1={g.dropX}
          x2={g.dropX}
          y1={g.plotTop - 4}
          y2={g.baselineY + 6}
          stroke={colors.ink1}
          strokeWidth={1.5}
          strokeOpacity={0.6}
          strokeDasharray={[3, 4]}
          strokeLinecap="round"
        />
      </Svg>

      <AxisLabels g={g} numberedBars={[]} dropLabel="right" showBarsWord={false} />
      <AppText variant="micro" color={colors.ink3} style={[styles.absolute, { left: 0, top: g.baselineY + 9 }]}>
        Start of the break
      </AppText>

      {stack.map((band) => {
        if (!band.label) return null;
        const index = band.labelStep - 1;
        const middle = valueToY(g, band.bottom[index] + band.values[index] / 2);
        return (
          <AppText
            key={band.id}
            variant="micro"
            color={band.labelMuted ? colors.ink2 : colors.ink1}
            style={[styles.absolute, { left: band.labelLeft * g.scale, top: middle - LABEL_HEIGHT / 2 }]}
          >
            {band.label}
          </AppText>
        );
      })}

      {levels.markers.map((marker) => (
        <View
          key={marker.number}
          style={[styles.marker, { left: barCentreX(g, marker.step) - 9, top: valueToY(g, marker.value) - 9 }]}
        >
          <AppText variant="micro" color={colors.onSignal}>
            {marker.number}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/** The three numbered captions under the chart. */
export function LevelsCaptions() {
  return (
    <View style={styles.captions}>
      {levels.markers.map((marker) => (
        <View key={marker.number} style={styles.caption}>
          <View style={styles.badge}>
            <AppText variant="micro" color={colors.onSignal}>
              {marker.number}
            </AppText>
          </View>
          <AppText variant="small" style={styles.captionText}>
            {marker.caption}
          </AppText>
        </View>
      ))}
    </View>
  );
}

export const LEVELS_TITLE: string = levels.title;

const styles = StyleSheet.create({
  absolute: { position: 'absolute' },
  marker: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.signal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  captions: { gap: 6 },
  caption: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  badge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.signal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  captionText: { flex: 1 },
});
