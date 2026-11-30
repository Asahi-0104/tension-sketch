// The legend row above a chart: a small swatch and a name for each thing drawn.

import { StyleSheet, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';

import { colors, withAlpha } from '@/theme';

import { AppText } from '../AppText';

export type LegendItem =
  /** The user's curve: a dashed coral line. */
  | { kind: 'curve'; label: string }
  /** A filled area, for example the missing tension: a small rounded square. */
  | { kind: 'area'; label: string; color: string; opacity: number }
  /** A solid line, for example "Before" and "After" on Build. */
  | { kind: 'line'; label: string; color: string; thickness: number };

export function ChartLegend({ items }: { items: LegendItem[] }) {
  return (
    <View style={styles.row}>
      {items.map((item) => (
        <View key={item.label} style={styles.item}>
          <Swatch item={item} />
          <AppText variant="micro" color={colors.ink2}>
            {item.label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

function Swatch({ item }: { item: LegendItem }) {
  if (item.kind === 'area') {
    return <View style={[styles.square, { backgroundColor: withAlpha(item.color, item.opacity) }]} />;
  }
  const dashed = item.kind === 'curve';
  return (
    <Svg width={18} height={12}>
      <Line
        x1={dashed ? -2.5 : 1}
        x2={dashed ? 20.5 : 17}
        y1={6}
        y2={6}
        stroke={dashed ? colors.signalStrong : item.color}
        strokeWidth={dashed ? 2 : item.thickness}
        strokeDasharray={dashed ? [5, 4] : undefined}
        strokeLinecap="round"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  row: { height: 14, flexDirection: 'row', alignItems: 'center', gap: 14 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  square: { width: 12, height: 12, borderRadius: 3 },
});
