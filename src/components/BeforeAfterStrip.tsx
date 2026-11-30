// The Before-After strip of the move screens (Figma components 11:311, 11:364, 11:406).
// It shows bars 13 to 16 and the drop, for one layer, without the move ("Before")
// and with it ("After"). What the move changes is drawn in coral.
//   Chords: bar 16 becomes the Dominant (V).
//   Bass:   all four bars hold the pedal note.
//   FX:     a rising ramp across the four bars.

import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { StripContent } from '@/engine/describe';
import type { MoveId } from '@/engine/types';
import { colors, radius } from '@/theme';

import { AppText } from './AppText';
import { Segmented } from './Segmented';

interface BeforeAfterStripProps {
  move: MoveId;
  /** Which version is shown. */
  after: boolean;
  onChange: (after: boolean) => void;
  /** The chords and notes of the current track. */
  content: StripContent;
  /** The width the strip has, in points. */
  width: number;
}

const GAP = 6;
const TITLES: Record<MoveId, string> = {
  chord: 'Chords in the last 4 bars',
  bass: 'Bass notes in the last 4 bars',
  sweep: 'FX in the last 4 bars',
};
const COLUMN_LABELS = ['bar 13', 'bar 14', 'bar 15', 'bar 16', 'drop'];

export function BeforeAfterStrip({ move, after, onChange, content, width }: BeforeAfterStripProps) {
  const column = (width - 4 * GAP) / 5;

  // What stands in the four bar tiles, and which of them the move has changed.
  let tiles: string[] = [];
  let changed: boolean[] = [];
  let dropText = '';
  if (move === 'chord') {
    tiles = after ? content.chordsAfter : content.chordsBefore;
    changed = [false, false, false, after];
    dropText = content.dropChord;
  } else if (move === 'bass') {
    tiles = after ? content.bassAfter : content.bassBefore;
    changed = [after, after, after, after];
    dropText = content.dropNote;
  }

  return (
    <View style={styles.block}>
      <Segmented labels={['Before', 'After']} active={after ? 1 : 0} onChange={(index) => onChange(index === 1)} testID="before-after" />
      <View style={styles.strip}>
        <AppText variant="micro" color={colors.ink3}>
          {TITLES[move]}
        </AppText>
        <View style={styles.row}>
          {COLUMN_LABELS.map((label) => (
            <AppText key={label} variant="micro" color={colors.ink3} style={[styles.columnLabel, { width: column }]}>
              {label}
            </AppText>
          ))}
        </View>
        <View style={styles.row} testID="strip-tiles">
          {move === 'sweep' ? (
            <>
              <View style={[styles.lane, { width: 4 * column + 3 * GAP }, after ? null : styles.laneEmpty]} testID="fx-lane">
                {after ? (
                  <>
                    <View style={styles.ramp}>
                      <Svg width="100%" height={34} viewBox="0 0 244 34" preserveAspectRatio="none">
                        <Path d="M0 34L244 0V34H0Z" fill={colors.signal} />
                      </Svg>
                    </View>
                    <AppText variant="micro" style={styles.rampLabel}>
                      Sweep rises
                    </AppText>
                  </>
                ) : (
                  <AppText variant="small" color={colors.ink3}>
                    No FX yet
                  </AppText>
                )}
              </View>
              <View style={[styles.tile, styles.dropTile, { width: column }]} />
            </>
          ) : (
            <>
              {tiles.map((text, index) => (
                <View
                  key={index}
                  style={[styles.tile, { width: column }, changed[index] ? styles.changedTile : null]}
                  testID={`strip-tile-${13 + index}`}
                >
                  <AppText variant="bodyStrong" color={changed[index] ? colors.onSignal : colors.ink1}>
                    {text}
                  </AppText>
                </View>
              ))}
              <View style={[styles.tile, styles.dropTile, { width: column }]} testID="strip-tile-drop">
                <AppText variant="bodyStrong">{dropText}</AppText>
              </View>
            </>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 12 },
  strip: { gap: 6 },
  row: { flexDirection: 'row', gap: GAP },
  columnLabel: { textAlign: 'center' },
  tile: {
    height: 44,
    borderRadius: radius.chip,
    backgroundColor: colors.bgRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  changedTile: { backgroundColor: colors.signal },
  dropTile: { backgroundColor: colors.line },
  lane: {
    height: 44,
    borderRadius: radius.chip,
    backgroundColor: colors.bgRaised,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  laneEmpty: { borderWidth: 1, borderColor: colors.line, borderStyle: 'dashed' },
  // The ramp sits 6 from the left, 5 from the top and 6.4 from the right of the lane, as in Figma.
  ramp: { position: 'absolute', left: 6, right: 6.4, top: 5, height: 34 },
  rampLabel: { position: 'absolute', left: '69.4%', top: 24 },
});
