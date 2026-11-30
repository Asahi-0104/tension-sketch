// The chart of "Your new build" (Figma frame 15, specification section 12.9),
// zoomed to bars 9 to 16:
//   Before   the track without moves, a grey line
//   After    the track with the switched-on moves, a dark line
//   Added    the area between the two, in mint
//   and the user's dashed coral curve.
// Switching a move changes the After line and the Added area at once (requirements 3, 6, 7).

import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { areaBetweenLines, tailedLinePath } from '@/engine/chartPaths';
import { MOVE_FIRST_BAR } from '@/engine/constants';
import { barStartX, chartGeometry } from '@/engine/geometry';
import { colors, radius } from '@/theme';

import { AppText } from './AppText';
import { AxisLabels, AxisLines, GridLines } from './chart/ChartParts';

interface BuildChartProps {
  width: number;
  /** The track totals without moves, 16 values. */
  before: number[];
  /** The track totals with the switched-on moves, 16 values. */
  after: number[];
  /** The user's curve, 16 values. */
  curve: number[];
  /** False when no move is on: then there is no Added area. */
  showAdded: boolean;
}

export function BuildChart({ width, before, after, curve, showAdded }: BuildChartProps) {
  const g = useMemo(() => chartGeometry('build', width), [width]);
  // The lines start one bar left of the chart, so they enter from its left edge.
  const fromBar = g.firstBar - 1;
  const bandLeft = barStartX(g, MOVE_FIRST_BAR);

  return (
    <View style={{ width: g.width, height: g.height, overflow: 'hidden' }} testID="build-chart">
      <Svg width={g.width} height={g.height}>
        {/* The pale band over the last four bars, where the moves act. */}
        <Rect
          x={bandLeft}
          y={g.plotTop - 6}
          width={g.dropX - bandLeft}
          height={g.plotHeight + 6}
          rx={radius.tag}
          fill={colors.ink1}
          fillOpacity={0.07}
        />
        <GridLines g={g} />
        {showAdded ? (
          <Path d={areaBetweenLines(after, before, g, fromBar)} fill={colors.mint} fillOpacity={0.22} testID="build-added" />
        ) : null}
        <Path d={tailedLinePath(before, g, fromBar)} fill="none" stroke={colors.ink3} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        <Path d={tailedLinePath(after, g, fromBar)} fill="none" stroke={colors.ink1} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        <Path
          d={tailedLinePath(curve, g, fromBar)}
          fill="none"
          stroke={colors.signalStrong}
          strokeWidth={2}
          strokeDasharray={[5, 5]}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <AxisLines g={g} longTickBars={[g.firstBar, MOVE_FIRST_BAR]} />
      </Svg>

      <AxisLabels g={g} numberedBars={[9, 10, 11, 12, 13, 14, 15, 16]} dropLabel="right" />
      {/* The tag sits above the band, 8 px in from its left edge. */}
      <AppText variant="micro" color={colors.ink3} style={{ position: 'absolute', left: bandLeft + 8, top: 2 }}>
        Last 4 bars
      </AppText>
    </View>
  );
}
