// client/src/components/ui.js
// The small pieces every screen is built from: theme, text, buttons, fields, segments,
// the round picker and the phone tabs. Square corners, Archivo, 48px touch targets.
import React, { createContext, useContext, useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { Colors, Fonts, Sizes, Type, tabular } from '../constants/theme';

// ---- Theme ----
export const ThemeContext = createContext({ mode: 'light', c: Colors.light, toggle: () => {} });
export const useTheme = () => useContext(ThemeContext);

// ---- Navigation (provided by App.js) ----
export const NavContext = createContext({ go: () => {}, back: () => {}, replace: () => {}, reset: () => {}, route: { name: 'tournaments' } });
export const useNav = () => useContext(NavContext);

// ---- Text ----
export function Txt({ style, mute, red, children, ...rest }) {
  const { c } = useTheme();
  return (
    <Text
      style={[{ fontFamily: Fonts.regular, fontSize: 16, color: mute ? c.mute : red ? c.red : c.ink }, tabular, style]}
      {...rest}
    >
      {children}
    </Text>
  );
}

export const H1 = ({ style, ...p }) => <Txt accessibilityRole="header" style={[Type.h1, style]} {...p} />;
export const H2 = ({ style, ...p }) => <Txt accessibilityRole="header" style={[Type.h2, style]} {...p} />;

// ---- Buttons ----
// kind: red (main action), ink (filled dark), line (outlined), ghost (text only), danger (red text).
export function Btn({ title, kind = 'red', onPress, disabled, small, full, style, textStyle, accessibilityLabel, children }) {
  const { c } = useTheme();
  const look = {
    red: { bg: c.red, fg: c.onRed, border: c.red },
    ink: { bg: c.ink, fg: c.bg, border: c.ink },
    line: { bg: 'transparent', fg: c.ink, border: c.ink },
    ghost: { bg: 'transparent', fg: c.ink, border: 'transparent' },
    danger: { bg: 'transparent', fg: c.red, border: 'transparent' },
  }[kind];
  const ghosty = kind === 'ghost' || kind === 'danger';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.btn,
        {
          minHeight: small || ghosty ? Sizes.buttonSm : Sizes.button,
          paddingHorizontal: ghosty ? 12 : 22,
          backgroundColor: pressed && !disabled ? (ghosty || kind === 'line' ? c.line : look.bg) : look.bg,
          borderColor: look.border,
          borderWidth: kind === 'line' ? Sizes.border : 0,
          opacity: disabled ? 0.4 : pressed && !ghosty && kind !== 'line' ? 0.88 : 1,
        },
        full && { alignSelf: 'stretch' },
        style,
      ]}
    >
      {children || <Text style={[styles.btnText, { color: look.fg }, textStyle]}>{title}</Text>}
    </Pressable>
  );
}

// An underlined text link with a 44px target.
export function LinkBtn({ title, onPress, style, red }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="link" style={[styles.link, style]} hitSlop={4}>
      <Text style={[styles.linkText, { color: red ? c.red : c.ink }]}>{title}</Text>
    </Pressable>
  );
}

export function IconBtn({ onPress, label, children, style }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.iconBtn, pressed && { backgroundColor: c.line }, style]}
    >
      {children}
    </Pressable>
  );
}

// ---- Inputs ----
export function Field({ label, error, hint, onBg, right, style, inputStyle, nativeID, ...input }) {
  const { c } = useTheme();
  const [focus, setFocus] = useState(false);
  return (
    <View style={style}>
      {label ? <Text style={[styles.label, { color: c.ink }]} nativeID={nativeID && `${nativeID}-label`}>{label}</Text> : null}
      <View style={styles.inputRow}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={c.mute}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          style={[
            styles.input,
            {
              backgroundColor: onBg ? c.bg : c.sf,
              color: c.ink,
              borderColor: error ? c.red : c.ink,
              borderWidth: focus ? 2.5 : Sizes.border,
              paddingHorizontal: focus ? 13 : 14,
            },
            right && { paddingRight: 84 },
            inputStyle,
          ]}
          {...input}
        />
        {right ? <View style={styles.inputRight}>{right}</View> : null}
      </View>
      {error && typeof error === 'string' ? <Txt red style={styles.fieldErr} accessibilityLiveRegion="polite">{error}</Txt> : null}
      {hint ? <Txt mute style={styles.hint} accessibilityLiveRegion="polite">{hint}</Txt> : null}
    </View>
  );
}

// ---- Choices ----
// A row of joined buttons, one pressed. options: [{ k, label }]
export function Seg({ options, value, onChange, full, disabled, label, style }) {
  const { c } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.seg, { borderColor: c.ink }, full && { alignSelf: 'stretch' }, style]}>
      {options.map((o) => {
        const on = o.k === value;
        return (
          <Pressable
            key={o.k}
            onPress={() => onChange(o.k)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, disabled: !!disabled }}
            style={({ pressed }) => [
              styles.segBtn,
              full && { flex: 1 },
              { backgroundColor: on ? c.ink : pressed ? c.line : 'transparent', opacity: disabled ? 0.4 : 1 },
            ]}
          >
            <Text style={[styles.segText, { color: on ? c.bg : c.ink }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// A square on/off switch with its label.
export function Toggle({ on, onPress, title, hint }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="switch" accessibilityState={{ checked: !!on }} style={styles.switch}>
      <View style={[styles.knobTrack, { backgroundColor: on ? c.ink : c.mute }]}>
        <View style={[styles.knob, { backgroundColor: c.sf, left: on ? 26 : 3 }]} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt style={{ fontFamily: Fonts.semibold }}>{title}</Txt>
        {hint ? <Txt mute style={{ fontSize: 14, marginTop: 2 }}>{hint}</Txt> : null}
      </View>
    </Pressable>
  );
}

// ---- Messages ----
export const ErrorText = ({ children, style }) =>
  children ? <Txt red accessibilityLiveRegion="assertive" style={[{ fontFamily: Fonts.semibold }, style]}>{children}</Txt> : null;

export function Notice({ children }) {
  const { c } = useTheme();
  return (
    <View style={[styles.notice, { backgroundColor: c.ink }]} accessibilityLiveRegion="polite">
      <Txt style={{ fontFamily: Fonts.semibold, color: c.bg }}>{children}</Txt>
    </View>
  );
}

// A red-edged box for "are you sure" questions.
export function Confirm({ children, style }) {
  const { c } = useTheme();
  return <View style={[styles.confirm, { borderColor: c.red, backgroundColor: c.sf }, style]}>{children}</View>;
}

// ---- Board pieces ----
export function Logo({ size = 24 }) {
  const { c } = useTheme();
  const q = size * (12 / 28);
  const o = size * (2 / 28);
  return (
    <View style={{ width: size, height: size, backgroundColor: c.ink }} accessibilityElementsHidden importantForAccessibility="no">
      <View style={{ position: 'absolute', left: size / 2, top: o, width: q, height: q, backgroundColor: c.bg }} />
      <View style={{ position: 'absolute', left: o, top: size / 2, width: q, height: q, backgroundColor: c.bg }} />
      <View style={{ position: 'absolute', left: size / 2, top: size / 2, width: q, height: q, backgroundColor: c.red }} />
    </View>
  );
}

export const Mark = ({ size = 13, style }) => {
  const { c } = useTheme();
  return <View style={[{ width: size, height: size, backgroundColor: c.red }, style]} />;
};

export function LiveDot({ black, size = 13 }) {
  const { c } = useTheme();
  return <View style={{ width: size, height: size, backgroundColor: black ? c.liveB : c.liveW }} />;
}

// One small square per round: filled when complete, red while playing, outlined still to come.
export function Pips({ kinds }) {
  const { c } = useTheme();
  return (
    <View style={styles.pips} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {kinds.map((k, i) => (
        <View
          key={i}
          style={[
            styles.pip,
            { borderColor: k === 'live' ? c.red : c.ink, backgroundColor: k === 'done' ? c.ink : k === 'live' ? c.red : 'transparent' },
          ]}
        />
      ))}
    </View>
  );
}

// One square per round. canOpen(n, round) says whether a round can be picked.
export function RoundPicker({ total, rounds, selected, onSelect, canOpen = () => true, full = true, label, style }) {
  const { c } = useTheme();
  const cells = [];
  for (let n = 1; n <= total; n++) {
    const r = rounds.find((x) => x.number === n);
    const open = r && canOpen(n, r);
    if (!open) {
      cells.push(
        <View
          key={n}
          accessibilityLabel={`Round ${n}, ${r ? 'not complete yet' : 'not paired yet'}`}
          style={[styles.rq, full && styles.rqFull, { borderColor: c.line, borderStyle: 'dashed' }]}
        >
          <Text style={[styles.rqText, { color: c.mute, fontFamily: Fonts.medium }]}>{n}</Text>
        </View>,
      );
      continue;
    }
    const live = r.status !== 'completed';
    const on = n === selected;
    const tone = live ? c.red : c.ink;
    cells.push(
      <Pressable
        key={n}
        onPress={() => onSelect(n)}
        accessibilityRole="button"
        accessibilityLabel={`Round ${n}${live ? ', in progress' : ''}`}
        accessibilityState={{ selected: on }}
        style={({ pressed }) => [
          styles.rq,
          full && styles.rqFull,
          { borderColor: tone, backgroundColor: on ? tone : pressed ? c.line : 'transparent' },
        ]}
      >
        <Text style={[styles.rqText, { color: on ? (live ? c.onRed : c.bg) : tone }]}>{n}</Text>
      </Pressable>,
    );
  }
  return (
    <View style={[styles.rounds, style]} accessibilityLabel="Round">
      {label ? <Txt style={{ fontFamily: Fonts.semibold, marginRight: 4 }}>{label}</Txt> : null}
      {cells}
    </View>
  );
}

// The three tournament tabs at the bottom of a phone screen.
export function PhoneTabs({ active, onChange }) {
  const { c } = useTheme();
  const tabs = [['pairings', 'Pairings'], ['standings', 'Standings'], ['players', 'Players']];
  return (
    <View style={[styles.ptabs, { backgroundColor: c.sf, borderTopColor: c.ink }]} accessibilityRole="tablist">
      {tabs.map(([k, label]) => {
        const on = k === active;
        return (
          <Pressable
            key={k}
            onPress={() => onChange(k)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[styles.ptab, on && { backgroundColor: c.ink }]}
          >
            <Text style={{ fontFamily: on ? Fonts.bold : Fonts.medium, fontSize: 16, color: on ? c.bg : c.ink }}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---- Icons, drawn with views so no icon font is needed ----
export function BackIcon({ color }) {
  return (
    <View style={{ width: 18, height: 14, justifyContent: 'center' }}>
      <View style={{ height: 2.2, backgroundColor: color, marginLeft: 1 }} />
      <View style={{ position: 'absolute', left: 1.5, width: 9, height: 9, borderLeftWidth: 2.2, borderBottomWidth: 2.2, borderColor: color, transform: [{ rotate: '45deg' }] }} />
    </View>
  );
}

export function CloseIcon({ color, size = 18, weight = 2.4 }) {
  const bar = { position: 'absolute', width: size * 1.3, height: weight, backgroundColor: color, left: (size - size * 1.3) / 2, top: (size - weight) / 2 };
  return (
    <View style={{ width: size, height: size }}>
      <View style={[bar, { transform: [{ rotate: '45deg' }] }]} />
      <View style={[bar, { transform: [{ rotate: '-45deg' }] }]} />
    </View>
  );
}

export function ThemeIcon({ color }) {
  return (
    <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: color, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 8, backgroundColor: color }} />
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 0 },
  btnText: { ...Type.button, textAlign: 'center' },
  link: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  linkText: { fontFamily: Fonts.medium, fontSize: 16, textDecorationLine: 'underline' },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  label: { ...Type.label, marginBottom: 8 },
  inputRow: { justifyContent: 'center' },
  input: { height: Sizes.input, borderRadius: 0, fontFamily: Fonts.regular, fontSize: 17 },
  inputRight: { position: 'absolute', right: 4, top: 0, bottom: 0, justifyContent: 'center' },
  fieldErr: { marginTop: 8, fontFamily: Fonts.semibold, fontSize: 15 },
  hint: { marginTop: 8, fontSize: 15 },
  seg: { flexDirection: 'row', borderWidth: Sizes.border, alignSelf: 'flex-start' },
  segBtn: { minHeight: 48, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  segText: { fontFamily: Fonts.semibold, fontSize: 16 },
  switch: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 48 },
  knobTrack: { width: 52, height: 29 },
  knob: { position: 'absolute', top: 3, width: 23, height: 23 },
  notice: { paddingVertical: 16, paddingHorizontal: 18 },
  confirm: { borderWidth: 2, padding: 16, gap: 12 },
  pips: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  pip: { width: 14, height: 14, borderWidth: 1.5 },
  rounds: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  rq: { width: 48, height: 48, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  rqFull: { flex: 1, width: undefined, height: 44, maxWidth: 64 },
  rqText: { fontFamily: Fonts.bold, fontSize: 18 },
  ptabs: { flexDirection: 'row', borderTopWidth: 2 },
  ptab: { flex: 1, height: 60, alignItems: 'center', justifyContent: 'center', paddingBottom: 4 },
});
