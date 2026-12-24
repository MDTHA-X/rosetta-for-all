// client/src/screens/TournamentDetailScreen.js
// A tournament: Pairings (or Enter results for its arbiters), Standings and Players,
// with the three tabs and the results bar docked at the bottom.
import React, { useState, useEffect, useCallback } from 'react';
import { View, ScrollView, Pressable, ActivityIndicator, RefreshControl, StyleSheet } from 'react-native';
import { TournamentService } from '../services/tournamentService';
import { RoundService } from '../services/roundService';
import { PlayerService } from '../services/playerService';
import StandingsTable, { leadText, TieBreaks } from '../components/StandingsTable';
import { PublicPairings, ResultCards, ResultBar, BeforeRound1 } from '../components/PairingTable';
import PlayerModal from '../components/PlayerModal';
import { useTheme, useNav, Txt, H1, Btn, Field, Seg, RoundPicker, PhoneTabs, ErrorText } from '../components/ui';
import { Fonts } from '../constants/theme';
import { roundState, scoresBefore, isActivePlayer } from '../utils/chess';

async function loadTournament(id, after) {
  const [t, data, players] = await Promise.all([
    TournamentService.getById(id),
    RoundService.getByTournament(id, true, after),
    PlayerService.getByTournament(id),
  ]);
  const byId = {};
  for (const p of players || []) byId[p.id] = p;
  return { t, rounds: data.rounds || [], standings: data.standings || [], players: players || [], byId };
}

export default function TournamentDetailScreen({ route, user }) {
  const { c } = useTheme();
  const nav = useNav();
  const tab = route.tab || 'pairings';
  const [m, setM] = useState(null);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [after, setAfter] = useState(null); // standings after this round (null: latest)
  const [afterRows, setAfterRows] = useState(null);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('rating');
  const [dialog, setDialog] = useState(null); // 'new' or a player

  const load = useCallback(async () => {
    try {
      const next = await loadTournament(route.id);
      setM(next);
      setError(null);
      return next;
    } catch (e) {
      setError(e.message);
      return null;
    }
  }, [route.id]);

  useEffect(() => { load(); }, [load]);

  // Standings after an earlier round come from the server, counted up to that round.
  useEffect(() => {
    if (!after || !m) { setAfterRows(null); return; }
    let live = true;
    RoundService.getByTournament(route.id, true, after)
      .then((d) => { if (live) setAfterRows(d.standings || []); })
      .catch((e) => { if (live) setActionError(e.message); });
    return () => { live = false; };
  }, [after, m, route.id]);

  const setTab = (k) => { setAsking(false); setActionError(null); nav.replace({ ...route, tab: k, round: undefined }); };
  const setRound = (n) => { setAsking(false); setActionError(null); nav.replace({ ...route, tab: 'pairings', round: n }); };
  const openPlayer = (pid) => nav.go({ name: 'player', id: route.id, pid });

  if (!m) {
    return (
      <View style={styles.center}>
        {error ? (
          <View style={{ gap: 14, padding: 16 }}>
            <ErrorText>{error}</ErrorText>
            <Btn kind="line" title="Try again" onPress={load} />
          </View>
        ) : <ActivityIndicator color={c.ink} />}
      </View>
    );
  }

  const manage = !!(user && (user.is_super || m.t.can_manage));
  const st = roundState(m.t, m.rounds);
  const wanted = route.round ? m.rounds.find((r) => r.number === route.round) : null;
  const round = wanted || st.live || st.last;
  const view = { ...m, st, round, before: round ? scoresBefore(m.standings, round.number) : {} };

  // Run one bar action at a time, and show what the server says if it refuses.
  const act = async (fn) => {
    if (busy) return;
    setBusy(true);
    setActionError(null);
    try {
      await fn();
    } catch (e) {
      setActionError(e.message);
    }
    setBusy(false);
  };

  const pair = () => act(async () => {
    const r = await RoundService.generate(m.t.id);
    setAsking(false);
    await load();
    nav.replace({ ...route, tab: 'pairings', round: r.round ? r.round.number : undefined });
  });
  const complete = () => act(async () => { await RoundService.complete(m.t.id, round.id); await load(); });
  const reopen = () => act(async () => { await RoundService.reopen(m.t.id, round.id); await load(); });
  const undo = () => act(async () => {
    await RoundService.deleteRound(m.t.id, round.id);
    setAsking(false);
    await load();
    const prev = round.number - 1;
    nav.replace({ ...route, tab: 'pairings', round: prev || undefined });
  });

  // Results show at once and save in the background, so the next board can be entered straight away.
  const setResult = async (p, result) => {
    if (!result || p.result === result) return;
    const before = p.result;
    p.result = result;
    setActionError(null);
    setM({ ...m });
    try {
      await RoundService.setPairingResult(m.t.id, p.id, result);
    } catch (e) {
      p.result = before;
      setActionError(`Board ${p.board}: ${e.message}`);
      setM((x) => ({ ...x }));
    }
  };

  const picker = round ? (
    <RoundPicker style={styles.padX} total={st.total} rounds={m.rounds} selected={round.number} onSelect={setRound} />
  ) : null;

  const thead = <H1 style={styles.thead}>{m.t.name}</H1>;

  let body;
  if (tab === 'pairings') {
    if (!round) {
      body = (
        <>
          {thead}
          <BeforeRound1 m={view} manage={manage} error={actionError} busy={busy} onPair={pair} onRegister={() => setDialog('new')} />
        </>
      );
    } else if (manage) {
      body = <ResultCards m={view} round={round} onSet={setResult} picker={picker} />;
    } else {
      body = (
        <>
          {thead}
          <View style={{ gap: 14 }}>
            {picker}
            <PublicPairings m={view} round={round} onPlayer={openPlayer} />
          </View>
        </>
      );
    }
  } else if (tab === 'standings') {
    const shown = after && st.completed.some((r) => r.number === after) ? after : st.lastDone;
    const rows = [...((after && afterRows) || m.standings)].sort((a, b) => a.rank - b.rank);
    if (!shown || !rows.length) {
      body = (
        <>
          {thead}
          <View style={[styles.padX, { gap: 14 }]}>
            <Txt style={{ fontSize: 17 }}>Standings appear here once round {st.live ? st.live.number : 1} is complete.</Txt>
            {st.live ? <Btn kind="line" title={`Follow round ${st.live.number}`} onPress={() => setRound(st.live.number)} style={{ alignSelf: 'flex-start' }} /> : null}
          </View>
        </>
      );
    } else {
      const { lead, sub } = leadText(rows, shown, st.total);
      body = (
        <>
          <View style={styles.phTop}>
            <H1 style={{ fontSize: 34, lineHeight: 36 }}>{lead}</H1>
            <Txt mute>{sub}</Txt>
            <RoundPicker
              total={st.total}
              rounds={m.rounds}
              selected={shown}
              canOpen={(n, r) => r.status === 'completed'}
              onSelect={(n) => setAfter(n === st.lastDone ? null : n)}
            />
          </View>
          <StandingsTable rows={rows} after={shown} onPlayer={openPlayer} />
          <TieBreaks />
        </>
      );
    }
  } else {
    const needle = q.trim().toLowerCase();
    const list = m.players
      .filter((p) => `${p.name} ${p.batch || ''}`.toLowerCase().includes(needle))
      .sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name)
        : sort === 'batch' ? String(a.batch || '').localeCompare(String(b.batch || '')) || b.rating - a.rating
          : b.rating - a.rating || a.name.localeCompare(b.name)));
    const active = m.players.filter(isActivePlayer).length;
    const out = m.players.length - active;
    body = (
      <>
        {thead}
        <View style={[styles.padX, { gap: 14 }]}>
          <View>
            <Txt accessibilityRole="header" style={styles.h2}>{m.players.length} {m.players.length === 1 ? 'player' : 'players'}</Txt>
            <Txt mute>{out ? `${active} active, ${out} sitting out of the next pairing` : m.players.length ? 'All of them will be paired' : 'Nobody is registered yet'}</Txt>
          </View>
          <Field placeholder="Name or batch" accessibilityLabel="Find by name or batch" value={q} onChangeText={setQ} autoCorrect={false} inputStyle={{ height: 48 }} />
          <Seg full label="Sort by" value={sort} onChange={setSort} options={[{ k: 'rating', label: 'Rating' }, { k: 'name', label: 'Name' }, { k: 'batch', label: 'Batch' }]} />
          {manage ? <Btn kind="red" title="Register player" onPress={() => setDialog('new')} full /> : null}
        </View>
        {list.length ? (
          <View style={{ borderTopWidth: 2, borderTopColor: c.ink }}>
            {list.map((p) => (
              <View key={p.id} style={[styles.pcard, { borderBottomColor: c.line }]}>
                <Pressable onPress={() => openPlayer(p.id)} accessibilityRole="link" style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}>
                  <Txt style={{ fontFamily: Fonts.bold, fontSize: 17 }}>{p.name}{p.title ? <Txt mute style={{ fontSize: 14 }}>  {p.title}</Txt> : null}</Txt>
                  <Txt mute style={{ fontSize: 14 }}>
                    {[p.rating, p.batch, p.sex].filter(Boolean).join(', ')}
                    {isActivePlayer(p) ? '' : <Txt red style={{ fontFamily: Fonts.bold, fontSize: 14 }}>, sitting out</Txt>}
                  </Txt>
                </Pressable>
                {manage ? <Btn kind="ghost" title="Edit" onPress={() => setDialog(p)} accessibilityLabel={`Edit ${p.name}`} /> : null}
              </View>
            ))}
          </View>
        ) : (
          <Txt style={[styles.padX, { fontSize: 16 }]}>{m.players.length ? 'No player or batch matches that.' : 'Nobody is registered yet.'}</Txt>
        )}
      </>
    );
  }

  const showBar = tab === 'pairings' && manage && round;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 24, gap: 14 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={c.ink} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
      >
        {body}
      </ScrollView>
      <View>
        {showBar ? (
          <ResultBar
            m={view}
            round={round}
            asking={asking}
            error={actionError}
            busy={busy}
            onAskUndo={() => { setAsking(true); setActionError(null); }}
            onKeep={() => setAsking(false)}
            onUndo={undo}
            onComplete={complete}
            onReopen={reopen}
            onPair={pair}
          />
        ) : null}
        <PhoneTabs active={tab} onChange={setTab} />
      </View>
      {manage ? (
        <PlayerModal
          visible={!!dialog}
          player={dialog && dialog !== 'new' ? dialog : null}
          tournamentId={m.t.id}
          onClose={() => setDialog(null)}
          onChanged={load}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  padX: { paddingHorizontal: 16 },
  thead: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 2, fontSize: 34, lineHeight: 36, letterSpacing: -1 },
  phTop: { paddingTop: 6, paddingHorizontal: 16, paddingBottom: 16, gap: 14 },
  h2: { fontFamily: Fonts.extrabold, fontSize: 30, lineHeight: 32, letterSpacing: -0.75, marginBottom: 6 },
  pcard: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 16, borderBottomWidth: 1 },
});
