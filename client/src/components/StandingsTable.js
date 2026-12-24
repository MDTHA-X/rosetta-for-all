// client/src/components/StandingsTable.js
// Ranking after a completed round: every game as a small square (colour of the pieces, result),
// Buchholz under the name, points on the right. Then how ties are broken.
import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Fonts } from '../constants/theme';
import { half, dec1, countWord, figureFor } from '../utils/chess';
import { useTheme, Txt, H2 } from './ui';

// "Three players share the lead on 3½", or "Tahmid Karim leads on 4".
export function leadText(rows, after, total) {
  const top = rows[0];
  const leaders = rows.filter((s) => s.score === top.score);
  const of = `after round ${after} of ${total}`;
  if (leaders.length === 1) {
    const next = rows[1];
    const gap = next ? top.score - next.score : 0;
    return {
      lead: `${top.name} leads on ${half(top.score)}`,
      sub: next ? `${gap === 0.5 ? 'Half a point' : half(gap) + (gap === 1 ? ' point' : ' points')} clear ${of}` : `${of.charAt(0).toUpperCase()}${of.slice(1)}`,
    };
  }
  const word = leaders.length === rows.length ? 'All' : countWord(leaders.length);
  const byBh = leaders[0].buchholz !== leaders[1].buchholz;
  return {
    lead: `${word} players share the lead on ${half(top.score)}`,
    sub: `${top.name} is first on ${byBh ? 'Buchholz' : 'tie-breaks'} ${of}`,
  };
}

function Mini({ s, after }) {
  const { c } = useTheme();
  const cells = [];
  for (let n = 1; n <= after; n++) {
    const g = (s.games || []).find((x) => x.round === n);
    if (!g) continue;
    if (g.isBye) {
      cells.push(<View key={n} style={[styles.mini, { borderColor: c.line }]}><Txt style={styles.miniText}>½</Txt></View>);
      continue;
    }
    const w = g.color === 'w';
    cells.push(
      <View key={n} style={[styles.mini, { borderColor: c.edge, backgroundColor: w ? c.wq : c.bq }]}>
        <Txt style={[styles.miniText, { color: w ? c.wi : c.bi }]}>{figureFor(g.result, w)}</Txt>
      </View>,
    );
  }
  return cells;
}

export default function StandingsTable({ rows, after, onPlayer }) {
  const { c } = useTheme();
  return (
    <View style={{ borderTopWidth: 2, borderTopColor: c.ink }}>
      {rows.map((s) => (
        <Pressable
          key={s.playerId}
          onPress={() => onPlayer(s.playerId)}
          accessibilityRole="link"
          accessibilityLabel={`Rank ${s.rank}, ${s.name}, ${half(s.score)} points, Buchholz ${dec1(s.buchholz)}`}
          style={({ pressed }) => [styles.srow, { borderBottomColor: c.line }, pressed && { backgroundColor: c.sf }]}
        >
          <Txt style={[styles.rk, s.rank <= 3 && { fontFamily: Fonts.extrabold }]}>{s.rank}</Txt>
          <View style={{ flex: 1 }}>
            <Txt style={styles.name} numberOfLines={1}>{s.name}{s.title ? <Txt mute style={{ fontSize: 14 }}>  {s.title}</Txt> : null}</Txt>
            <View style={styles.minis}>
              <Mini s={s} after={after} />
              <Txt mute style={{ marginLeft: 8, fontSize: 14 }}>BH {dec1(s.buchholz)}</Txt>
            </View>
          </View>
          <Txt style={styles.pts}>{half(s.score)}</Txt>
        </Pressable>
      ))}
    </View>
  );
}

const TIEBREAKS = [
  ['Pts', 'Points. A win is 1, a draw or a bye is ½.'],
  ['BH', 'Buchholz. The total score of everyone the player has faced.'],
  ['BH-1', 'Median Buchholz. The same total without the best and worst opponent, from the third game on.'],
  ['SB', 'Sonneborn-Berger. Full score of each beaten opponent, half the score of each drawn one.'],
  ['Koya', 'Points taken from opponents who are on half their points or better.'],
  ['TPR', 'Performance rating. Shown for reference, it does not break ties.'],
];

export function TieBreaks() {
  const { c } = useTheme();
  return (
    <View style={styles.tb}>
      <H2 style={{ fontSize: 28, lineHeight: 31 }}>How ties are broken</H2>
      <Txt style={{ lineHeight: 23 }}>
        Players level on points are separated by Buchholz, then median Buchholz, Sonneborn-Berger and Koya. If they are still level, it goes to most wins, then higher rating, then the game between them.
      </Txt>
      <View>
        {TIEBREAKS.map(([k, v]) => (
          <View key={k} style={[styles.dl, { borderTopColor: c.line }]}>
            <Txt style={{ width: 64, fontFamily: Fonts.extrabold }}>{k}</Txt>
            <Txt mute style={{ flex: 1, fontSize: 15, lineHeight: 21 }}>{v}</Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  srow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 76, paddingVertical: 8, paddingHorizontal: 16, borderBottomWidth: 1 },
  rk: { width: 30, fontFamily: Fonts.medium, fontSize: 19 },
  name: { fontFamily: Fonts.bold, fontSize: 17, lineHeight: 21 },
  minis: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 3, marginTop: 6 },
  mini: { width: 24, height: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  miniText: { fontFamily: Fonts.bold, fontSize: 14, lineHeight: 16 },
  pts: { fontFamily: Fonts.bold, fontSize: 38, lineHeight: 40 },
  tb: { padding: 16, gap: 16 },
  dl: { flexDirection: 'row', gap: 8, paddingVertical: 14, borderTopWidth: 1 },
});
