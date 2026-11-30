// The parts every chart shares, drawn as in the Figma frames (specification, Appendix D):
//   GridLines   four pale horizontal lines at 25, 50, 75 and 100
//   AxisLines   the baseline, a tick at the start of every bar, and the dashed drop line
//   AxisLabels  "More tension" with its arrow, the bar numbers, "Bars" and "Drop"
// GridLines and AxisLines go inside an <Svg>. AxisLabels is ordinary text laid over the chart.

import { StyleSheet, View } from 'react-native';
import { G, Line } from 'react-native-svg';

import { barCentreX, barStartX, valueToY, type ChartGeometry } from '@/engine/geometry';
import { colors, Icon } from '@/theme';

import { AppText } from '../AppText';

/** How far the drop line reaches above the plot and below the baseline. */
const DROP_ABOVE = 4;
const DROP_BELOW = 6;
/** Height of one line of the small chart text (the `micro` style). */
export const LABEL_HEIGHT = 14;

export function GridLines({ g }: { g: ChartGeometry }) {
  return (
    <G>
      {[25, 50, 75, 100].map((value) => {
        const y = valueToY(g, value);
        return (
          <Line key={value} x1={0} x2={g.width} y1={y} y2={y} stroke={colors.line} strokeWidth={1} strokeOpacity={0.6} strokeLinecap="round" />
        );
      })}
    </G>
  );
}

interface AxisLinesProps {
  g: ChartGeometry;
  /** Bars that get a long tick. The drop always gets one. */
  longTickBars: number[];
}

export function AxisLines({ g, longTickBars }: AxisLinesProps) {
  const ticks: { x: number; length: number }[] = [];
  for (let bar = g.firstBar; bar <= g.lastBar; bar++) {
    ticks.push({ x: barStartX(g, bar), length: longTickBars.includes(bar) ? 6 : 3 });
  }
  ticks.push({ x: g.dropX, length: 6 });
  return (
    <G>
      <Line x1={0} x2={g.width} y1={g.baselineY} y2={g.baselineY} stroke={colors.ink3} strokeWidth={1} strokeOpacity={0.7} strokeLinecap="round" />
      {ticks.map((tick) => (
        <Line
          key={tick.x}
          x1={tick.x}
          x2={tick.x}
          y1={g.baselineY}
          y2={g.baselineY + tick.length}
          stroke={colors.ink3}
          strokeWidth={1}
          strokeOpacity={0.7}
          strokeLinecap="round"
        />
      ))}
      <Line
        x1={g.dropX}
        x2={g.dropX}
        y1={g.plotTop - DROP_ABOVE}
        y2={g.baselineY + DROP_BELOW}
        stroke={colors.ink1}
        strokeWidth={1.5}
        strokeOpacity={0.6}
        strokeDasharray={[3, 4]}
        strokeLinecap="round"
      />
    </G>
  );
}

interface AxisLabelsProps {
  g: ChartGeometry;
  /** Bars that get their number under the axis. */
  numberedBars: number[];
  /** "Drop" sits centred on the drop line on the Sketch canvas and to its right on the other charts. */
  dropLabel: 'centre' | 'right';
  /** The "Levels" chart has no bar numbers and no "Bars". */
  showBarsWord?: boolean;
}

export function AxisLabels({ g, numberedBars, dropLabel, showBarsWord = true }: AxisLabelsProps) {
  const numbersTop = g.baselineY + 9;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={styles.moreTension}>
        {/* The arrow-right icon, turned to point up. */}
        <View style={styles.arrow}>
          <Icon name="arrow-right" size={12} color={colors.ink3} />
        </View>
        <AppText variant="micro" color={colors.ink3}>
          More tension
        </AppText>
      </View>

      {dropLabel === 'centre' ? (
        <View style={[styles.centred, { left: g.dropX - 40, width: 80, top: 2 }]}>
          <AppText variant="micro">Drop</AppText>
        </View>
      ) : (
        <AppText variant="micro" style={[styles.label, { left: g.dropX + 5, top: 2 }]}>
          Drop
        </AppText>
      )}

      {numberedBars.map((bar) => (
        <View key={bar} style={[styles.centred, { left: barCentreX(g, bar) - 20, width: 40, top: numbersTop }]}>
          <AppText variant="micro" color={colors.ink3}>
            {bar}
          </AppText>
        </View>
      ))}
      {showBarsWord ? (
        <AppText variant="micro" color={colors.ink3} style={[styles.label, { right: 0, top: numbersTop }]}>
          Bars
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { position: 'absolute' },
  centred: { position: 'absolute', alignItems: 'center' },
  moreTension: { position: 'absolute', left: 0, top: 2, height: LABEL_HEIGHT, flexDirection: 'row', alignItems: 'center', gap: 4 },
  arrow: { transform: [{ rotate: '-90deg' }] },
});
