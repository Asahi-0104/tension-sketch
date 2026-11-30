// The one theme file of the app (requirement 2: "Colours live in one theme file").
// Every colour, text style, radius and shadow used by a component comes from here.
// The values are the variables and styles of the Figma file, mode "Day"
// (page "Style guide", notes in docs/figma/style-guide.md).

import { Platform, type TextStyle, type ViewStyle } from 'react-native';

// ---------------------------------------------------------------------------
// Colours: 18 tokens, 17 different colours (on/signal equals ink/1).
// ---------------------------------------------------------------------------

export const colors = {
  /** Screen background. Also the tab bar, and the pause icon on coral. */
  bgBase: '#F5F7FF',
  /** Cards, panels, sheets, selected segments, text on dark pills. */
  bgSurface: '#FFFFFF',
  /** Controls, chips, icon tiles, the segmented track. */
  bgRaised: '#EDF0FB',
  /** Borders, dividers, grid lines, the meter track. */
  line: '#DCE1F3',
  /** Switch track when off. */
  controlOff: '#C9D0E6',
  /** Main text, the Lift handle, the playhead, the "After" line. */
  ink1: '#27304D',
  /** Secondary text, small icons. */
  ink2: '#556080',
  /** Captions, axis labels, the "Before" line. */
  ink3: '#677191',
  /** Text on coral fills. */
  onSignal: '#27304D',
  /** Coral: the primary button, the gap fill, switches that are on. */
  signal: '#FF8D78',
  /** Coral, pressed. */
  signalPressed: '#F47A64',
  /** Strong coral: the user's curve, coral numbers, coral icons. */
  signalStrong: '#EE6A52',
  /** Success only: "Matches your curve", "Added", a correct answer. */
  mint: '#167F61',
  /** Layer colours, bottom to top of every stacked chart. */
  layer1: '#D4EEF9', // hi-hats
  layer2: '#B8DDF7', // bass
  layer3: '#A9C4F5', // melody
  layer4: '#9FA8F0', // chords, and the "now" fill of the score meter
  layer5: '#8B8AE6', // FX
} as const;

export type ColorKey = keyof typeof colors;

/** The 18 tokens in the order of the Figma style guide, for the Hello styles screen. */
export const colorTokens: { token: string; key: ColorKey; use: string }[] = [
  { token: 'bg/base', key: 'bgBase', use: 'Screen background' },
  { token: 'bg/surface', key: 'bgSurface', use: 'Cards and panels' },
  { token: 'bg/raised', key: 'bgRaised', use: 'Controls, chips, tiles' },
  { token: 'line', key: 'line', use: 'Borders, dividers, grid' },
  { token: 'control/off', key: 'controlOff', use: 'Switch, off state' },
  { token: 'ink/1', key: 'ink1', use: 'Main text' },
  { token: 'ink/2', key: 'ink2', use: 'Secondary text' },
  { token: 'ink/3', key: 'ink3', use: 'Labels and axis text' },
  { token: 'on/signal', key: 'onSignal', use: 'Text on accent fills' },
  { token: 'signal', key: 'signal', use: 'Accent fills: buttons, switches' },
  { token: 'signal/pressed', key: 'signalPressed', use: 'Accent, pressed' },
  { token: 'signal/strong', key: 'signalStrong', use: 'Your curve, accent icons' },
  { token: 'mint', key: 'mint', use: 'Success' },
  { token: 'layer/1', key: 'layer1', use: 'Layer: hi-hats, drums' },
  { token: 'layer/2', key: 'layer2', use: 'Layer: bass' },
  { token: 'layer/3', key: 'layer3', use: 'Layer: melody' },
  { token: 'layer/4', key: 'layer4', use: 'Layer: chords' },
  { token: 'layer/5', key: 'layer5', use: 'Layer: FX' },
];

/** The colour of each layer, by layer id. */
export const layerColors = {
  hihats: colors.layer1,
  bass: colors.layer2,
  melody: colors.layer3,
  chords: colors.layer4,
  fx: colors.layer5,
} as const;

/** A token colour with transparency, for example the gap fill: withAlpha(colors.signal, 0.22). */
export function withAlpha(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// ---------------------------------------------------------------------------
// Type: one family, Manrope, in three weights. 10 styles.
// ---------------------------------------------------------------------------

/** Font names as loaded in app/_layout.tsx. */
export const fonts = {
  medium: 'Manrope_500Medium',
  semiBold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
} as const;

/**
 * A fixed-width system font. Used only on the hidden Dev checks screen, for the
 * data table that must line up like the output of tools/audio/check.py.
 * It is not part of the style guide.
 */
export const monoFont = Platform.select({ ios: 'Menlo', default: 'monospace' });

// Letter spacing is -1.5% of the size on the three display styles, 0 elsewhere.
export const type = {
  displayL: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 34, letterSpacing: -0.42 },
  displayM: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 30, letterSpacing: -0.36 },
  displayNum: { fontFamily: fonts.bold, fontSize: 30, lineHeight: 34, letterSpacing: -0.45 },
  title: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 24, letterSpacing: 0 },
  body: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22, letterSpacing: 0 },
  bodyStrong: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 22, letterSpacing: 0 },
  small: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, letterSpacing: 0 },
  smallStrong: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 18, letterSpacing: 0 },
  micro: { fontFamily: fonts.semiBold, fontSize: 11, lineHeight: 14, letterSpacing: 0 },
  button: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 20, letterSpacing: 0 },
} as const satisfies Record<string, TextStyle>;

export type TypeKey = keyof typeof type;

/** The 10 text styles in the order of the Figma style guide, with its sample texts. */
export const typeTokens: { name: string; key: TypeKey; weight: string; sample: string }[] = [
  { name: 'display/l', key: 'displayL', weight: 'Bold', sample: 'Sketch your build-up' },
  { name: 'display/m', key: 'displayM', weight: 'Bold', sample: 'How your track builds' },
  { name: 'display/num', key: 'displayNum', weight: 'Bold', sample: '77  95' },
  { name: 'title', key: 'title', weight: 'Bold', sample: 'Lift the last 4 bars' },
  { name: 'body', key: 'body', weight: 'Medium', sample: 'Add a loop and sketch how tension should rise before the drop.' },
  { name: 'body/strong', key: 'bodyStrong', weight: 'Bold', sample: 'house_loop_v3' },
  { name: 'small', key: 'small', weight: 'Medium', sample: 'Play both, then pick one. Use your ears, no theory needed.' },
  { name: 'small/strong', key: 'smallStrong', weight: 'Bold', sample: 'Tension score at bar 16' },
  { name: 'micro', key: 'micro', weight: 'SemiBold', sample: 'More tension   Last 4 bars   Drop' },
  { name: 'button', key: 'button', weight: 'Bold', sample: 'Compare with my track' },
];

// ---------------------------------------------------------------------------
// Shape and layout
// ---------------------------------------------------------------------------

export const radius = {
  /** Panels: the chart cards and the cards on the move screens. */
  panel: 20,
  /** Cards and buttons. */
  card: 16,
  /** Controls: fields, the segmented track, menus. */
  control: 12,
  /** Chord chips and strip tiles. */
  chip: 10,
  /** The selected segment inside the segmented control. */
  segment: 9,
  /** Menu rows, picker options, stepper tiles, the logo tile. */
  small: 8,
  /** Small tags on charts. */
  tag: 6,
  /** Step bars. */
  bar: 2,
  /** Fully round. */
  pill: 999,
} as const;

export const layout = {
  /** Width of the Figma frames. Charts scale from this width to the real screen width. */
  designWidth: 390,
  /** Padding at the left and right of every screen. */
  side: 20,
  appBarHeight: 52,
  /** Height of the tab bar above the bottom inset: border, padding, icon and label. */
  tabBarContentHeight: 63,
  /** The space the Figma tab bar leaves under its tabs (80 - 63). Used when the device has no bottom inset. */
  tabBarMinBottom: 17,
  buttonHeight: 52,
  /** The smallest touch target (section 16.1). */
  minTouch: 44,
  /** Stroke width of the outline icons at every size. */
  iconStroke: 1.8,
} as const;

/** shadow/card: x 0, y 4, blur 16, #27304D at 7%. */
export const shadowCard: ViewStyle = {
  boxShadow: `0px 4px 16px 0px ${withAlpha(colors.ink1, 0.07)}`,
};
