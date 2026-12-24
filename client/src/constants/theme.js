// client/src/constants/theme.js
// Tokens from the "Rosetta chess results" design, the same values as client/public/css/app.css.
// Square corners everywhere, Archivo type, 48px buttons and 52px inputs.

const light = {
  bg: '#F0F1EF', // page
  sf: '#FFFFFF', // cards, inputs, white squares
  ink: '#131413', // text, borders, filled buttons
  mute: '#5A5E5A', // secondary text
  line: '#D0D3CE', // hairlines, hover
  red: '#CF250C', // the one accent: actions, live, errors
  onRed: '#FFFFFF',
  // White and black squares on the board tiles
  wq: '#FFFFFF', wi: '#131413', wm: '#5A5E5A', wl: '#DFE1DD',
  bq: '#131413', bi: '#FFFFFF', bm: '#B2B6B1', bl: '#343734',
  edge: '#131413',
  liveW: '#CF250C', liveB: '#FF6244',
  scrim: 'rgba(19, 20, 19, 0.55)',
};

const dark = {
  ...light,
  bg: '#1C1E1C', sf: '#262926', ink: '#F3F4F1', mute: '#A9AEA8', line: '#3E423E',
  red: '#FF6244', onRed: '#131413',
  wq: '#F3F4F1', wl: '#D5D8D3', bq: '#090A09', bl: '#2C2F2C', edge: '#4A4E4A',
  scrim: 'rgba(0, 0, 0, 0.6)',
};

// Older names, kept so any screen still using them reads the new palette.
const alias = (c) => ({
  ...c,
  background: c.bg,
  surface: c.sf,
  surfaceSubtle: c.bg,
  border: c.line,
  borderHighlight: c.ink,
  primary: c.red,
  primaryText: c.onRed,
  text: c.ink,
  textBright: c.ink,
  textMuted: c.mute,
  danger: c.red,
});

export const Colors = { light: alias(light), dark: alias(dark) };

// Archivo ships as static files (client/assets/fonts), one family name per weight,
// because Android ignores fontWeight on custom fonts.
export const Fonts = {
  regular: 'Archivo-Regular', // 400
  medium: 'Archivo-Medium', // 500
  semibold: 'Archivo-SemiBold', // 600-650
  bold: 'Archivo-Bold', // 700-750
  extrabold: 'Archivo-ExtraBold', // 800
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  pad: 16, // page edge on a phone
};

export const Sizes = {
  button: 48,
  buttonSm: 44,
  input: 52,
  border: 1.5, // inputs, outlined buttons, segments
  heavy: 2, // section rules, the add-account box
};

// Type scale for phone layouts. letterSpacing is in points (the design's em values times size).
export const Type = {
  display: { fontFamily: Fonts.extrabold, fontSize: 36, lineHeight: 38, letterSpacing: -1.1 },
  h1: { fontFamily: Fonts.extrabold, fontSize: 30, lineHeight: 33, letterSpacing: -0.9 },
  h2: { fontFamily: Fonts.extrabold, fontSize: 24, lineHeight: 27, letterSpacing: -0.5 },
  h3: { fontFamily: Fonts.bold, fontSize: 19, lineHeight: 24, letterSpacing: -0.2 },
  body: { fontFamily: Fonts.regular, fontSize: 16, lineHeight: 23 },
  bodyStrong: { fontFamily: Fonts.semibold, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: Fonts.regular, fontSize: 14, lineHeight: 19 },
  smallStrong: { fontFamily: Fonts.semibold, fontSize: 14, lineHeight: 19 },
  label: { fontFamily: Fonts.semibold, fontSize: 15, lineHeight: 20 },
  button: { fontFamily: Fonts.semibold, fontSize: 16 },
  digit: { fontFamily: Fonts.extrabold, fontSize: 32, lineHeight: 34, letterSpacing: -1 },
};

// Older scale, mapped onto Archivo.
export const Typography = {
  titleLarge: Type.h1,
  titleMedium: Type.h2,
  titleSmall: Type.h3,
  bodyRegular: Type.small,
  bodyMedium: { ...Type.small, fontFamily: Fonts.medium },
  caption: { fontFamily: Fonts.regular, fontSize: 12, lineHeight: 16 },
  button: Type.button,
};

// Tabular figures keep scores and ratings lined up.
export const tabular = { fontVariant: ['tabular-nums'] };
