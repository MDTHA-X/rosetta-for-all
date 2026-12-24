// client/src/screens/PlayerScreen.js
// Player card: one player's rank, points, games and tie-breaks, built from the games
// the server already returns with the standings, plus their board in the round being played.
import React, { useState, useEffect, useCallback } from 'react';
import { View, ScrollView, Pressable, ActivityIndicator, StyleSheet } from 'react-native';
import { TournamentService } from '../services/tournamentService';
import { RoundService } from '../services/roundService';
import { PlayerService } from '../services/playerService';
import { useTheme, useNav, Txt, H2, Btn, LiveDot, ErrorText } from '../components/ui';
import { Fonts } from '../constants/theme';
import { half, dec1, figureFor, pointsFor, roundState, sides } from '../utils/chess';

async function load(id, pid) {
  const [t, data, players] = await Promise.all([
    TournamentService.getById(id),
    RoundService.getByTournament(id, true),
    PlayerService.getByTournament(id),
  ]);
  const byId = {};
  for (const p of players || []) byId[p.id] = p;
  const p = byId[pid];
  if (!p) throw new Error('This player is not registered in this tournament.');
  const rounds = data.rounds || [];
  const standings = data.standings || [];
  const rankOf = {};
  for (const s of standings) rankOf[s.playerId] = s.rank;
  return { t, rounds, standings, players, byId, p, rankOf, st: roundState(t, rounds), s: standings.find((x) => x.playerId === p.id) || null };
}

// Completed games, then this player's board in the round being played.
function gameRows(m) {
  const rows = (m.s ? m.s.games : []).map((g) => ({ ...g, live: false }));
  const live = m.st.live;
  if (live) {
    const id = m.p.id;
    const p = (live.pairings || []).find((x) => x.white_id === id || x.black_id === id || (x.is_bye && x.bye_for_id === id));
    if (p && p.is_bye) rows.push({ round: live.number, isBye: true, live: true });
    else if (p) {
      const white = p.white_id === id;
      const opp = white ? p.black_id : p.white_id;
      rows.push({ round: live.number, opponentId: opp, opponentName: m.byId[opp] ? m.byId[opp].name : 'Removed player', color: white ? 'w' : 'b', result: p.result, isBye: false, live: true });
    }
  }
  return rows.sort((a, b) => a.round - b.round);
}

function Games({ m, onPlayer }) {
  const { c } = useTheme();
  const rows = gameRows(m);
  if (!rows.length) return <Txt mute>No games yet. Round 1 has not been paired.</Txt>;
  let total = 0;
  return (
    <View>
      <View style={[styles.gHead, { borderBottomColor: c.ink }]}>
        <Txt style={[styles.th, { width: 34 }]}>Rd</Txt>
        <Txt style={[styles.th, { width: 72 }]}>Result</Txt>
        <Txt style={[styles.th, { flex: 1 }]}>Opponent</Txt>
        <Txt style={[styles.th, { width: 64, textAlign: 'right' }]}>Total</Txt>
      </View>
      {rows.map((g) => {
        let square;
        let who;
        let right;
        if (g.isBye) {
          total += 0.5;
          square = <View style={[styles.rsq, { borderColor: c.line }]}><Txt style={styles.rsqText}>½</Txt></View>;
          who = <><Txt style={styles.opp}>Bye</Txt><Txt mute style={styles.oppSub}>Half a point</Txt></>;
          right = <Txt style={styles.tot}>{half(total)}</Txt>;
        } else {
          const opp = m.byId[g.opponentId];
          const rank = m.rankOf[g.opponentId];
          const sub = [opp && opp.title, opp && opp.rating, rank ? `rank ${rank}` : ''].filter(Boolean).join(', ');
          const done = !!sides(g.result);
          if (done) total += pointsFor(g.result, g.color === 'w');
          const playing = g.live && !done;
          const w = g.color === 'w';
          square = (
            <View style={[styles.rsq, { borderColor: c.edge, backgroundColor: w ? c.wq : c.bq }]} accessibilityLabel={w ? 'White' : 'Black'}>
              {playing ? <LiveDot black={!w} /> : <Txt style={[styles.rsqText, { color: w ? c.wi : c.bi }]}>{figureFor(g.result, w)}</Txt>}
            </View>
          );
          who = (
            <Pressable disabled={!opp} onPress={() => onPlayer(g.opponentId)} accessibilityRole={opp ? 'link' : undefined}>
              <Txt style={styles.opp}>{opp ? opp.name : g.opponentName}</Txt>
              {sub ? <Txt mute style={styles.oppSub}>{sub}</Txt> : null}
            </Pressable>
          );
          right = playing ? <Txt red style={{ fontSize: 16, fontFamily: Fonts.semibold, textAlign: 'right' }}>Playing</Txt> : <Txt style={styles.tot}>{half(total)}</Txt>;
        }
        return (
          <View key={g.round} style={[styles.gRow, { borderBottomColor: c.line }]}>
            <Txt mute style={{ width: 34, fontFamily: Fonts.semibold }}>{g.round}</Txt>
            <View style={{ width: 72 }}>{square}</View>
            <View style={{ flex: 1 }}>{who}</View>
            <View style={{ width: 64 }}>{right}</View>
          </View>
        );
      })}
    </View>
  );
}

function Stats({ m }) {
  const { c } = useTheme();
  const s = m.s;
  if (!s) return null;
  const diff = s.tpr ? Math.round(s.tpr) - (Number(m.p.rating) || 0) : null;
  const perfNote = diff === null ? 'Needs a played game' : diff > 0 ? `${diff} above rating` : diff < 0 ? `${-diff} below rating` : 'Same as rating';
  const items = [
    [s.tpr ? Math.round(s.tpr) : '–', 'Performance', perfNote],
    [`${s.whiteCount}–${s.blackCount}`, 'White and Black', 'Games with each colour'],
    [dec1(s.buchholz), 'Buchholz', 'First tie-break'],
    [dec1(s.medianBuchholz), 'Median Buchholz', 'Second tie-break'],
    [dec1(s.sonnebornBerger), 'Sonneborn-Berger', 'Third tie-break'],
    [dec1(s.koya), 'Koya', 'Fourth tie-break'],
  ];
  return (
    <View>
      <H2 style={styles.h2}>After round {m.st.lastDone}</H2>
      <View style={styles.stats}>
        {items.map(([v, k, note]) => (
          <View key={k} style={[styles.stat, { borderTopColor: c.ink }]}>
            <Txt style={styles.v}>{v}</Txt>
            <Txt style={{ marginTop: 8, fontFamily: Fonts.semibold }}>{k}</Txt>
            <Txt mute style={{ fontSize: 15 }}>{note}</Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

export default function PlayerScreen({ route }) {
  const { c } = useTheme();
  const nav = useNav();
  const [m, setM] = useState(null);
  const [error, setError] = useState(null);

  const get = useCallback(async () => {
    try { setM(await load(route.id, route.pid)); setError(null); } catch (e) { setError(e.message); }
  }, [route.id, route.pid]);
  useEffect(() => { get(); }, [get]);

  if (!m) {
    return (
      <View style={styles.center}>
        {error ? (
          <View style={{ gap: 14, padding: 16 }}>
            <ErrorText>{error}</ErrorText>
            <Btn kind="line" title="Try again" onPress={get} />
          </View>
        ) : <ActivityIndicator color={c.ink} />}
      </View>
    );
  }

  const { p, s } = m;
  const field = m.standings.length || m.players.length;
  const played = s ? s.played + s.byes : 0;
  // Opening an opponent swaps this card, so Back still returns to the list it came from.
  const onPlayer = (pid) => nav.replace({ name: 'player', id: route.id, pid });
  // The tournament link goes to its standings, reusing the tournament screen underneath if there is one.
  const toStandings = () => {
    const prev = nav.stack[nav.stack.length - 2];
    const standings = { name: 'tournament', id: route.id, tab: 'standings' };
    if (prev && prev.name === 'tournament' && prev.id === route.id) { nav.back(); nav.replace(standings); } else nav.replace(standings);
  };
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={[styles.duoW, { backgroundColor: c.wq }]}>
        <Pressable onPress={toStandings} accessibilityRole="link" style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
          <Txt style={{ color: c.wi, fontFamily: Fonts.semibold, textDecorationLine: 'underline' }}>{m.t.name}</Txt>
        </Pressable>
        <View>
          <Txt accessibilityRole="header" style={[styles.name, { color: c.wi }]}>{p.name}</Txt>
          <Txt style={{ marginTop: 14, fontSize: 17, color: c.wm }}>
            Rated <Txt style={{ color: c.wi, fontFamily: Fonts.bold, fontSize: 17 }}>{p.rating}</Txt>{p.title ? `, ${p.title}` : ''}{p.batch ? `, ${p.batch}` : ''}
          </Txt>
        </View>
      </View>
      <View style={[styles.duoB, { backgroundColor: c.bq }]}>
        <View>
          <Txt style={[styles.bigRank, { color: c.bi }]}>{s ? s.rank : '–'}</Txt>
          <Txt style={[styles.cap, { color: c.bm }]}>{s ? `Rank among ${field} players` : 'Not ranked yet'}</Txt>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Txt style={[styles.bigPts, { color: c.bi }]}>{half(s ? s.score : 0)}</Txt>
          <Txt style={[styles.cap, { color: c.bm }]}>Points from {played} {played === 1 ? 'game' : 'games'}</Txt>
        </View>
      </View>
      <View style={styles.card}>
        <View>
          <H2 style={styles.h2}>Games</H2>
          <Games m={m} onPlayer={onPlayer} />
        </View>
        <Stats m={m} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  duoW: { paddingVertical: 20, paddingHorizontal: 16, gap: 24 },
  name: { fontFamily: Fonts.extrabold, fontSize: 46, lineHeight: 44, letterSpacing: -1.8 },
  duoB: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 24, paddingVertical: 20, paddingHorizontal: 16 },
  bigRank: { fontFamily: Fonts.bold, fontSize: 150, lineHeight: 130, letterSpacing: -4 },
  bigPts: { fontFamily: Fonts.bold, fontSize: 72, lineHeight: 66 },
  cap: { marginTop: 18, fontSize: 15 },
  card: { paddingTop: 24, paddingHorizontal: 16, gap: 40 },
  h2: { fontSize: 30, lineHeight: 32, marginBottom: 14 },
  gHead: { flexDirection: 'row', paddingVertical: 10, borderBottomWidth: 2 },
  th: { fontFamily: Fonts.semibold, fontSize: 14 },
  gRow: { flexDirection: 'row', alignItems: 'center', minHeight: 72, borderBottomWidth: 1, paddingVertical: 6 },
  rsq: { width: 60, height: 58, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  rsqText: { fontFamily: Fonts.bold, fontSize: 36, lineHeight: 40 },
  opp: { fontFamily: Fonts.bold, fontSize: 18, lineHeight: 22 },
  oppSub: { fontSize: 15 },
  tot: { fontFamily: Fonts.bold, fontSize: 22, textAlign: 'right' },
  stats: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 28 },
  stat: { width: '45%', flexGrow: 1, paddingVertical: 16, borderTopWidth: 2 },
  v: { fontFamily: Fonts.bold, fontSize: 40, lineHeight: 42 },
});
