// client/src/components/Piece.js
// The red art panel on Login and Change password: a king or rook, white on the left half
// and black on the right. Drawn from plain views (rectangles, trapezoids, circles), so the
// app needs no SVG library. Coordinates follow the web drawing (viewBox 60 0 280 420).
import React from 'react';
import { View, StyleSheet } from 'react-native';

const ART_RED = '#CF250C';

// Shapes in design units. trap: top and bottom widths around a centre line.
const KING = [
  { t: 'rect', x: 188, y: 8, w: 24, h: 78 },
  { t: 'rect', x: 164, y: 32, w: 72, h: 24 },
  { t: 'circle', cx: 200, cy: 120, r: 36 },
  { t: 'circle', cx: 136, cy: 150, r: 52 },
  { t: 'circle', cx: 264, cy: 150, r: 52 },
  { t: 'trap', cx: 200, y: 150, top: 300, bottom: 144, h: 82 },
  { t: 'rect', x: 120, y: 240, w: 160, h: 24 },
  { t: 'trap', cx: 200, y: 274, top: 128, bottom: 204, h: 88 },
  { t: 'rect', x: 78, y: 372, w: 244, h: 56 },
];

const ROOK = [
  { t: 'rect', x: 96, y: 60, w: 44, h: 40 },
  { t: 'rect', x: 176, y: 60, w: 48, h: 40 },
  { t: 'rect', x: 260, y: 60, w: 44, h: 40 },
  { t: 'rect', x: 96, y: 94, w: 208, h: 50 },
  { t: 'trap', cx: 200, y: 144, top: 208, bottom: 144, h: 30 },
  { t: 'rect', x: 126, y: 184, w: 148, h: 20 },
  { t: 'trap', cx: 200, y: 214, top: 120, bottom: 192, h: 148 },
  { t: 'rect', x: 78, y: 372, w: 244, h: 56 },
];

const OX = 60; // left edge of the drawing in design units
const W = 280;
const H = 430;

function shape(s, k, color, i) {
  if (s.t === 'rect') {
    return <View key={i} style={{ position: 'absolute', left: (s.x - OX) * k, top: s.y * k, width: s.w * k, height: s.h * k, backgroundColor: color }} />;
  }
  if (s.t === 'circle') {
    return <View key={i} style={{ position: 'absolute', left: (s.cx - s.r - OX) * k, top: (s.cy - s.r) * k, width: s.r * 2 * k, height: s.r * 2 * k, borderRadius: s.r * k, backgroundColor: color }} />;
  }
  // A trapezoid from the border trick: a zero-height box with one coloured border and two clear ones.
  const wide = Math.max(s.top, s.bottom);
  const narrow = Math.min(s.top, s.bottom);
  const side = ((wide - narrow) / 2) * k;
  const down = s.bottom > s.top;
  return (
    <View
      key={i}
      style={{
        position: 'absolute',
        left: (s.cx - wide / 2 - OX) * k,
        top: s.y * k,
        width: wide * k,
        height: 0,
        borderLeftWidth: side,
        borderRightWidth: side,
        borderLeftColor: 'transparent',
        borderRightColor: 'transparent',
        [down ? 'borderBottomWidth' : 'borderTopWidth']: s.h * k,
        [down ? 'borderBottomColor' : 'borderTopColor']: color,
      }}
    />
  );
}

export default function Piece({ kind = 'king', height = 240, label }) {
  const shapes = kind === 'rook' ? ROOK : KING;
  const k = (height * 0.88) / H;
  const w = W * k;
  const drawing = (color) => <View style={{ width: w, height: H * k }}>{shapes.map((s, i) => shape(s, k, color, i))}</View>;
  return (
    <View
      style={[styles.art, { height }]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label || `A chess ${kind}, half white and half black`}
    >
      <View style={{ width: w, height: H * k, flexDirection: 'row' }}>
        <View style={{ width: w / 2, overflow: 'hidden' }}>{drawing('#FFFFFF')}</View>
        <View style={{ width: w / 2, overflow: 'hidden' }}>
          <View style={{ marginLeft: -w / 2 }}>{drawing('#131413')}</View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { backgroundColor: ART_RED, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
});
