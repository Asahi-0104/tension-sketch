// Requirement 2, "Hello styles": one example of everything in the style guide.
// A swatch for each colour, a line of text in each of the 10 text styles, and all 25 icons.
// Compare this screen with the "Style guide" page of the Figma file.

import { ScrollView, StyleSheet, View } from 'react-native';

import { useGo } from '@/navigation/useGo';
import { AppBar } from '@/components/AppBar';
import { AppText } from '@/components/AppText';
import {
  colors,
  colorTokens,
  Icon,
  ICON_NAMES,
  layout,
  radius,
  type,
  typeTokens,
  useScreenInsets,
} from '@/theme';

export default function HelloStylesScreen() {
  const nav = useGo();
  const insets = useScreenInsets();
  const distinctColors = new Set(colorTokens.map((token) => colors[token.key])).size;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <AppBar title="Hello styles" onBack={() => nav.back()} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <AppText variant="title">Colours</AppText>
        <AppText variant="small" color={colors.ink2} testID="colour-count">
          {colorTokens.length} tokens, {distinctColors} different colours
        </AppText>
        <View style={styles.grid}>
          {colorTokens.map((token) => (
            <View key={token.token} style={styles.swatchItem} testID="colour-swatch">
              <View style={[styles.swatch, { backgroundColor: colors[token.key] }]} />
              <AppText variant="smallStrong">{token.token}</AppText>
              <AppText variant="small" color={colors.ink2}>
                {colors[token.key]}
              </AppText>
              <AppText variant="micro" color={colors.ink3}>
                {token.use}
              </AppText>
            </View>
          ))}
        </View>

        <AppText variant="title" style={styles.sectionGap}>
          Type
        </AppText>
        {typeTokens.map((token) => (
          <View key={token.name} style={styles.typeRow} testID="type-row">
            <AppText variant="smallStrong">{token.name}</AppText>
            <AppText variant="micro" color={colors.ink3}>
              Manrope {token.weight}, {type[token.key].fontSize} / {type[token.key].lineHeight}
            </AppText>
            <AppText variant={token.key}>{token.sample}</AppText>
          </View>
        ))}

        <AppText variant="title" style={styles.sectionGap}>
          Icons (24 px grid, 1.8 px stroke)
        </AppText>
        <View style={styles.grid}>
          {ICON_NAMES.map((name) => (
            <View key={name} style={styles.iconItem} testID="icon-tile">
              <View style={styles.iconTile}>
                <Icon name={name} />
              </View>
              <AppText variant="micro" color={colors.ink2} numberOfLines={1}>
                {name}
              </AppText>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgBase },
  content: { paddingHorizontal: layout.side, paddingTop: 8, gap: 8 },
  sectionGap: { marginTop: 28 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8 },
  swatchItem: { width: 108, gap: 2 },
  swatch: {
    height: 56,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.line,
    marginBottom: 2,
  },
  typeRow: { gap: 2, marginTop: 8 },
  iconItem: { width: 78, alignItems: 'center', gap: 6 },
  iconTile: {
    width: 56,
    height: 56,
    borderRadius: radius.control,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
