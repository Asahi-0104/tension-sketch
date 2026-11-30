// The score card of the Lift screen (requirement 7; Figma frames 07 and 08).
// It shows what the score means and what drives it:
//   - the score of the track now, next to the value of the user's curve in the same bar,
//   - a meter from 0 to 100: a violet fill up to "now", a coral tick at the curve's value,
//     and a coral segment that grows while the zone is lifted,
//   - one line that explains the calculation.

import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { colors, Icon } from '@/theme';

import { AppText } from './AppText';
import { Card } from './Card';

/** The one-line explanation that always goes with the score (requirement 7). */
export const SCORE_EXPLANATION = '0 to 100: how loud, bright and busy each layer sounds in this bar, added together.';

interface ScoreCardProps {
  /** For example "Tension score at bar 16". */
  title: string;
  /** The track's score in that bar. */
  now: number;
  /** The value of the user's curve in that bar. */
  target: number;
  /** How far the zone is lifted, 0 to 1. The coral segment follows it while the finger moves. */
  progress: SharedValue<number>;
  /** Opens the glossary at "Tension score". */
  onInfo: () => void;
}

export function ScoreCard({ title, now, target, progress, onInfo }: ScoreCardProps) {
  // The coral segment runs from "now" to "now + to add". Its full length is the gap in this bar.
  const gap = Math.max(0, target - now);
  const segmentStyle = useAnimatedStyle(() => {
    const p = progress.value < 0 ? 0 : progress.value > 1 ? 1 : progress.value;
    return { width: `${p * gap}%` };
  });

  return (
    <Card style={styles.card} testID="score-card">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}. What is the tension score?`}
        onPress={onInfo}
        hitSlop={{ top: 13, bottom: 13, left: 8, right: 8 }}
        style={styles.title}
        testID="score-info"
      >
        <AppText variant="smallStrong" color={colors.ink2} testID="score-title">
          {title}
        </AppText>
        <Icon name="info" size={16} color={colors.ink3} />
      </Pressable>

      <View style={styles.numbers}>
        <View>
          <AppText variant="displayNum" testID="score-now">
            {now}
          </AppText>
          <AppText variant="micro" color={colors.ink3}>
            now
          </AppText>
        </View>
        <Icon name="arrow-right" size={20} color={colors.ink3} />
        <View>
          <AppText variant="displayNum" color={colors.signalStrong} testID="score-target">
            {target}
          </AppText>
          <AppText variant="micro" color={colors.ink3}>
            your curve
          </AppText>
        </View>
      </View>

      <View style={styles.meter} accessibilityLabel={`Meter: ${now} now, ${target} on your curve`}>
        <View style={styles.meterTrack}>
          <View style={[styles.meterNow, { width: `${now}%` }]} />
          <Animated.View style={[styles.meterAdded, { left: `${now}%` }, segmentStyle]} testID="score-added" />
        </View>
        <View style={[styles.meterTick, { left: `${target}%` }]} />
      </View>

      <AppText variant="small" color={colors.ink3} testID="score-explanation">
        {SCORE_EXPLANATION}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 10 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  numbers: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  meter: { height: 14, justifyContent: 'center' },
  meterTrack: { height: 6, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden' },
  meterNow: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3, backgroundColor: colors.layer4 },
  meterAdded: { position: 'absolute', top: 0, bottom: 0, backgroundColor: colors.signal },
  // The tick is 3 wide and centred on the curve's value.
  meterTick: {
    position: 'absolute',
    top: 0,
    width: 3,
    height: 14,
    marginLeft: -1.5,
    borderRadius: 1.5,
    backgroundColor: colors.signalStrong,
  },
});
