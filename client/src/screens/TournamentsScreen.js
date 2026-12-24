// client/src/screens/TournamentsScreen.js
// Main: the tournament being played with its boards, then every other tournament.
import React, { useState, useEffect, useCallback } from 'react';
import { View, ScrollView, Pressable, ActivityIndicator, RefreshControl, StyleSheet } from 'react-native';
import { TournamentService } from '../services/tournamentService';
import { RoundService } from '../services/roundService';
import { PlayerService } from '../services/playerService';
import TournamentCard from '../components/TournamentCard';
import { useTheme, useNav, Txt, H2, Btn, Mark, LiveDot, ErrorText } from '../components/ui';
import { Fonts } from '../constants/theme';
import { category, sides, roundState, games } from '../utils/chess';

async function loadAll() {
  const list = await TournamentService.getAll();
  const rounds = await Promise.all(
    list.map((t) => RoundService.getByTournament(t.id).then((d) => d.rounds || (Array.isArray(d) ? d : [])).catch(() => [])),
  );
  list.forEach((t, i) => { t.rounds = rounds[i]; });
  const active = list.filter((t) => t.status !== 'completed');
  const feat = active.find((t) => roundState(t, t.rounds).live) || active.find((t) => t.rounds.length) || active[0] || null;
  const players = feat ? await PlayerService.getByTournament(feat.id) : [];
  const byId = {};
  for (const p of players) byId[p.id] = p;
  return { list, feat, players, byId };
}

// One board: a white square and a black square, with the result or a live dot.
function Tile({ p, byId, flip, onPress }) {
  const { c } = useTheme();
  const square = (black, name, fig, lost, live) => (
    <View style={[styles.sq, { backgroundColor: black ? c.bq : c.wq }]}>
      <View style={styles.sqTop}>
        {live ? <LiveDot black={black} /> : <Txt style={[styles.dig, { color: black ? c.bi : c.wi }, lost && { opacity: 0.55 }]}>{fig}</Txt>}
      </View>
      <Txt numberOfLines={2} style={[styles.sqName, { color: black ? c.bi : c.wi }]}>{name}</Txt>
    </View>
  );
  let w;
  let b;
  let label;
  if (p.is_bye) {
    const P = byId[p.bye_for_id];
    w = square(false, P ? P.name : '—', '½', false, false);
    b = square(true, 'Bye', '', false, false);
    label = `${P ? P.name : 'A player'} has a bye`;
  } else {
    const W = byId[p.white_id];
    const B = byId[p.black_id];
    const s = sides(p.result);
    w = square(false, W ? W.name : 'Withdrawn player', s && s.w, s && s.wLost, !s);
    b = square(true, B ? B.name : 'Withdrawn player', s && s.b, s && s.bLost, !s);
    label = `Board ${p.board}: ${W ? W.name : '?'} against ${B ? B.name : '?'}, ${s ? `${s.w}-${s.b}` : 'still playing'}`;
  }
  return (
    <Pressable onPress={onPress} accessibilityRole="link" accessibilityLabel={label} style={[styles.bd, flip && { flexDirection: 'row-reverse' }]}>
      {w}
      {b}
    </Pressable>
  );
}

function Hero({ m, onOpen }) {
  const { c } = useTheme();
  const t = m.feat;
  const st = roundState(t, t.rounds);
  const round = st.live || st.last;
  let lead;
  if (!round) lead = 'Round 1 is not paired yet.';
  else if (st.live) lead = `Round ${st.live.number} of ${st.total} is being played.`;
  else if (st.last.number >= st.total) lead = `All ${st.total} rounds are complete.`;
  else lead = `Round ${st.last.number} of ${st.total} is complete.`;
  const boards = round ? [...round.pairings].sort((a, b) => (a.is_bye - b.is_bye) || a.board - b.board).slice(0, 6) : [];
  const follow = () => onOpen(t, round ? 'pairings' : 'players', round ? round.number : undefined);
  const followLabel = round ? (st.live ? `Follow round ${round.number}` : `See round ${round.number}`) : 'See the players';
  return (
    <View style={styles.hero}>
      <View style={styles.pad}>
        <Pressable onPress={() => onOpen(t, 'pairings', round ? round.number : undefined)} accessibilityRole="link">
          <Txt accessibilityRole="header" style={styles.heroTitle}>{t.name}</Txt>
        </Pressable>
        <View style={styles.status}>
          <Mark />
          <Txt style={{ fontFamily: Fonts.bold, flexShrink: 1 }}>{lead}</Txt>
        </View>
      </View>
      {boards.length ? (
        <View style={[styles.hall, { borderColor: c.edge }]}>
          {boards.map((p, i) => (
            <View key={p.id || i} style={styles.cell}>
              <Tile p={p} byId={m.byId} flip={Math.floor(i / 2) % 2 === 1} onPress={() => onOpen(t, 'pairings', round.number)} />
            </View>
          ))}
        </View>
      ) : null}
      <View style={styles.pad}>
        <Btn kind="red" title={followLabel} onPress={follow} full style={{ height: 52 }} textStyle={{ fontSize: 17, fontFamily: Fonts.bold }} />
      </View>
    </View>
  );
}

export default function TournamentsScreen({ user }) {
  const { c } = useTheme();
  const nav = useNav();
  const [m, setM] = useState(null);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [asking, setAsking] = useState(null);
  const isSuper = !!(user && user.is_super);

  const load = useCallback(async () => {
    try {
      setM(await loadAll());
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const open = (t, tab = 'pairings', round) => nav.go({ name: 'tournament', id: t.id, tab, round });

  const remove = async (t) => {
    try {
      await TournamentService.delete(t.id);
      setAsking(null);
      await load();
    } catch (e) {
      setError(e.message);
    }
  };

  if (!m) {
    return (
      <View style={styles.center}>
        {error ? (
          <View style={{ gap: 14, padding: 16 }}>
            <ErrorText>{error}</ErrorText>
            <Btn kind="line" title="Try again" onPress={load} />
          </View>
        ) : (
          <ActivityIndicator color={c.ink} />
        )}
      </View>
    );
  }

  const rest = m.list.filter((t) => !m.feat || t.id !== m.feat.id);
  return (
    <ScrollView
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={{ paddingBottom: 32 }}
      refreshControl={<RefreshControl refreshing={refreshing} tintColor={c.ink} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
    >
      {m.feat ? (
        <Hero m={m} onOpen={open} />
      ) : (
        <View style={[styles.hero, styles.pad]}>
          <Txt accessibilityRole="header" style={styles.heroTitle}>Rosetta For All</Txt>
          <Txt>No tournament is being played right now.</Txt>
        </View>
      )}

      <View style={styles.list}>
        <View style={styles.listBar}>
          <H2 style={{ flexGrow: 1 }}>{m.feat ? 'More tournaments' : 'Tournaments'}</H2>
          {isSuper ? <Btn kind="red" small title="New tournament" onPress={() => nav.go({ name: 'tform' })} /> : null}
        </View>
        <ErrorText style={{ marginBottom: 8 }}>{error}</ErrorText>
        <View style={[styles.rows, { borderTopColor: c.ink }]}>
          {rest.map((t) => (
            <TournamentCard
              key={t.id}
              tournament={t}
              rounds={t.rounds}
              isSuper={isSuper}
              asking={asking === t.id}
              onSelect={() => open(t)}
              onEdit={() => nav.go({ name: 'tform', id: t.id })}
              onAskDelete={() => { setAsking(t.id); setError(null); }}
              onKeep={() => setAsking(null)}
              onDelete={() => remove(t)}
            />
          ))}
          {!m.list.length ? <Txt style={styles.empty}>There are no tournaments yet.</Txt> : null}
          {m.list.length && !rest.length ? <Txt mute style={styles.empty}>No other tournaments.</Txt> : null}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pad: { paddingHorizontal: 16 },
  hero: { paddingTop: 10, gap: 16 },
  heroTitle: { fontFamily: Fonts.extrabold, fontSize: 40, lineHeight: 41, letterSpacing: -1.2 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 12 },
  hall: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 2, borderBottomWidth: 2 },
  cell: { width: '50%' },
  bd: { flexDirection: 'row', minHeight: 96 },
  sq: { flex: 1, paddingVertical: 9, paddingHorizontal: 10, justifyContent: 'space-between', gap: 6 },
  sqTop: { minHeight: 32, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'flex-start' },
  dig: { fontFamily: Fonts.bold, fontSize: 36, lineHeight: 34 },
  sqName: { fontFamily: Fonts.semibold, fontSize: 14, lineHeight: 16 },
  list: { paddingTop: 20, paddingHorizontal: 16, gap: 10 },
  listBar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  rows: { borderTopWidth: 2 },
  empty: { paddingVertical: 24, fontSize: 17 },
});
