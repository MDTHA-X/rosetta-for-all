// client/src/components/PairingTable.js
// One round's boards. The public list shows white and black halves with the result;
// arbiters get result cards (1–0, ½, 0–1, and forfeits) and a bar to complete, reopen, undo or pair.
import React, { useState } from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Fonts } from '../constants/theme';
import { sides, games, sortBoards, ptsLabel, FORFEITS, isActivePlayer } from '../utils/chess';
import { useTheme, Txt, Btn, LiveDot, ErrorText } from './ui';

// Who is on a board, ready to print.
export function seat(m, id) {
  const p = m.byId[id];
  return {
    id,
    name: p ? p.name : 'Removed player',
    title: p ? p.title : '',
    rating: p ? p.rating : '',
    pts: ptsLabel((m.before && m.before[id]) || 0),
    known: !!p,
  };
}

const missingBoards = (round) => games(round).filter((p) => !p.result).map((p) => p.board);

// ---- Public ----
function Row({ m, p, onPlayer }) {
  const { c } = useTheme();
  const W = seat(m, p.white_id);
  const B = seat(m, p.black_id);
  const s = sides(p.result);
  const half = (S, fig, lost, black) => (
    <Pressable
      onPress={S.known ? () => onPlayer(S.id) : undefined}
      accessibilityRole={S.known ? 'link' : undefined}
      style={[styles.half, { backgroundColor: black ? c.bq : c.wq }, black && { flexDirection: 'row-reverse' }]}
    >
      <View style={[{ flex: 1 }, black && { alignItems: 'flex-end' }]}>
        <Txt numberOfLines={2} style={[styles.who, { color: black ? c.bi : c.wi, fontFamily: lost ? Fonts.medium : Fonts.bold }, black && { textAlign: 'right' }]}>{S.name}</Txt>
        <Txt style={[styles.sub, { color: black ? c.bm : c.wm }]}>{S.rating}, {S.pts}</Txt>
      </View>
      {s ? (
        <Txt style={[styles.dig, { color: black ? c.bi : c.wi }, lost && { opacity: 0.55 }]}>{fig}</Txt>
      ) : (
        <LiveDot black={black} />
      )}
    </Pressable>
  );
  return (
    <View
      style={[styles.prow]}
      accessibilityLabel={`Board ${p.board}: ${W.name} against ${B.name}, ${s ? `${s.w}-${s.b}` : 'still playing'}`}
    >
      {half(W, s && s.w, s && s.wLost, false)}
      {half(B, s && s.b, s && s.bLost, true)}
    </View>
  );
}

export function PublicPairings({ m, round, onPlayer }) {
  const { c } = useTheme();
  const boards = sortBoards(round);
  const g = games(round);
  const done = g.filter((p) => p.result).length;
  const bye = boards.find((p) => p.is_bye);
  const finished = round.status === 'completed' || done === g.length;
  return (
    <View style={{ gap: 14 }}>
      <Txt style={styles.padX}>
        <Txt style={{ fontFamily: Fonts.bold, fontSize: 15 }}>{finished ? `All ${g.length} games finished.` : `${done} of ${g.length} finished.`}</Txt>
        {finished ? null : <Txt mute style={{ fontSize: 15 }}> Red squares are still playing.</Txt>}
      </Txt>
      <View style={{ borderTopWidth: 2, borderTopColor: c.edge }}>
        {boards.filter((p) => !p.is_bye).map((p) => <Row key={p.id} m={m} p={p} onPlayer={onPlayer} />)}
        {bye ? (
          <Txt style={styles.bye}>
            <Txt style={{ fontFamily: Fonts.bold, fontSize: 15 }}>{seat(m, bye.bye_for_id).name}</Txt> has a bye, half a point.
          </Txt>
        ) : null}
      </View>
    </View>
  );
}

// ---- Enter results ----
// The three result buttons sit on the board's white and black halves, so their colours are fixed.
function ResultButtons({ p, locked, onSet }) {
  const btn = (r, label, aria, look) => {
    const on = p.result === r;
    return (
      <Pressable
        key={r}
        onPress={() => onSet(p, r)}
        disabled={locked}
        accessibilityRole="button"
        accessibilityLabel={`Board ${p.board}, ${aria}`}
        accessibilityState={{ selected: on, disabled: !!locked }}
        style={[styles.resBtn, on ? look.on : look.off]}
      >
        <Txt style={[styles.resText, { color: on ? look.on.fg : look.off.fg }]}>{label}</Txt>
      </Pressable>
    );
  };
  return (
    <View style={styles.res} accessibilityLabel="Result">
      {btn('1-0', '1–0', 'White wins', {
        off: { backgroundColor: 'transparent', borderColor: '#131413', fg: '#131413' },
        on: { backgroundColor: '#131413', borderColor: '#131413', fg: '#FFFFFF' },
      })}
      {btn('1/2', '½', 'draw', {
        off: { backgroundColor: '#C4C8C3', borderColor: '#C4C8C3', fg: '#131413' },
        on: { backgroundColor: '#131413', borderColor: '#FFFFFF', fg: '#FFFFFF' },
      })}
      {btn('0-1', '0–1', 'Black wins', {
        off: { backgroundColor: 'transparent', borderColor: '#FFFFFF', fg: '#FFFFFF' },
        on: { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF', fg: '#131413' },
      })}
    </View>
  );
}

// Forfeits are rare, so they open from a small button instead of three more buttons.
function Forfeits({ p, locked, onSet }) {
  const [open, setOpen] = useState(false);
  const current = FORFEITS.find(([k]) => k === p.result);
  return (
    <View style={styles.ffWrap}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        disabled={locked}
        accessibilityRole="button"
        accessibilityLabel={`Board ${p.board}, forfeits`}
        accessibilityState={{ expanded: open }}
        style={[styles.ff, current ? styles.ffOn : null, locked && { opacity: 0.5 }]}
      >
        <Txt style={[styles.ffText, { color: current ? '#FFFFFF' : '#9A9F9A' }]}>{current ? current[1] : 'Forfeit…'}</Txt>
      </Pressable>
      {open ? (
        <View style={styles.ffMenu}>
          {FORFEITS.map(([k, label]) => (
            <Pressable
              key={k}
              onPress={() => { setOpen(false); onSet(p, k); }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.ffItem, (pressed || p.result === k) && { backgroundColor: '#DFE1DD' }]}
            >
              <Txt style={{ color: '#131413', fontFamily: p.result === k ? Fonts.bold : Fonts.medium, fontSize: 15 }}>{label}</Txt>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function ResultCard({ m, p, locked, onSet }) {
  const { c } = useTheme();
  const W = seat(m, p.white_id);
  const B = seat(m, p.black_id);
  return (
    <View style={[styles.rcard, { borderColor: c.edge }]}>
      <View style={[styles.rcNo, !p.result && { backgroundColor: c.red }]}>
        <Txt style={{ fontFamily: Fonts.bold, color: p.result ? c.mute : c.onRed }} accessibilityLabel={`Board ${p.board}${p.result ? '' : ', no result yet'}`}>{p.board}</Txt>
      </View>
      <View style={{ flex: 1 }}>
        <View style={styles.rcBg} pointerEvents="none">
          <View style={{ flex: 1, backgroundColor: c.wq }} />
          <View style={{ flex: 1, backgroundColor: c.bq }} />
        </View>
        <View style={styles.names}>
          <Txt numberOfLines={2} style={[styles.rcName, { color: c.wi }]}>{W.name}</Txt>
          <Txt numberOfLines={2} style={[styles.rcName, { color: c.bi, textAlign: 'right' }]}>{B.name}</Txt>
        </View>
        <ResultButtons p={p} locked={locked} onSet={onSet} />
        <Forfeits p={p} locked={locked} onSet={onSet} />
      </View>
    </View>
  );
}

export function ResultCards({ m, round, onSet, onSelectRound, picker }) {
  const { c } = useTheme();
  const locked = round.status === 'completed';
  const g = games(round);
  const left = missingBoards(round).length;
  const done = g.length - left;
  const bye = sortBoards(round).find((p) => p.is_bye);
  return (
    <View style={{ gap: 14 }}>
      <View style={styles.padX}>
        <View style={styles.phRound}>
          <Txt accessibilityRole="header" style={styles.phH1}>Round {round.number}</Txt>
          <Txt style={{ fontFamily: Fonts.semibold }} accessibilityLiveRegion="polite">
            {locked ? 'Complete' : left ? `${left} ${left === 1 ? 'board' : 'boards'} to go` : 'All results are in'}
          </Txt>
        </View>
        <View style={[styles.progLine, { backgroundColor: c.line }]}>
          <View style={{ height: 8, backgroundColor: c.red, width: `${g.length ? Math.round((done / g.length) * 100) : 100}%` }} />
        </View>
      </View>
      {picker}
      <View style={[styles.padX, { gap: 14 }]}>
        {g.map((p) => <ResultCard key={p.id} m={m} p={p} locked={locked} onSet={onSet} />)}
        {bye ? (
          <Txt style={{ fontSize: 15 }}>
            <Txt style={{ fontFamily: Fonts.bold, fontSize: 15 }}>{seat(m, bye.bye_for_id).name}</Txt> has a bye, half a point.
          </Txt>
        ) : null}
      </View>
    </View>
  );
}

// The bar above the tabs: what to do with the round.
export function ResultBar({ m, round, asking, error, busy, onAskUndo, onKeep, onUndo, onComplete, onReopen, onPair }) {
  const { c } = useTheme();
  const n = round.number;
  const isLast = round === m.rounds[m.rounds.length - 1];
  const wrap = (children) => (
    <View style={[styles.bar, { backgroundColor: c.sf, borderTopColor: c.ink }]}>
      {error ? <ErrorText style={{ width: '100%' }}>{error}</ErrorText> : null}
      {children}
    </View>
  );
  if (round.status === 'completed') {
    if (!isLast) return wrap(<Txt style={styles.barText}>Round {n} is complete. Only the latest round can be reopened.</Txt>);
    const more = n < m.st.total && m.t.status !== 'completed';
    return wrap(
      <>
        <Txt style={[styles.barText, { fontFamily: Fonts.semibold }]} accessibilityLiveRegion="polite">Round {n} is complete.{more ? '' : ' All rounds are played.'}</Txt>
        <Btn kind="line" title="Reopen to edit results" onPress={onReopen} disabled={busy} style={styles.barBtn} />
        {more ? <Btn kind="red" title={`Pair round ${n + 1}`} onPress={onPair} disabled={busy} style={styles.barBtn} /> : null}
      </>,
    );
  }
  const g = games(round);
  const miss = missingBoards(round);
  if (asking) {
    const entered = g.length - miss.length;
    return wrap(
      <>
        <Txt style={styles.barText}>
          <Txt style={{ fontFamily: Fonts.bold, fontSize: 15 }}>Undo round {n}? </Txt>
          Its {g.length} {g.length === 1 ? 'pairing' : 'pairings'}
          {entered ? ` and the ${entered} ${entered === 1 ? 'result' : 'results'} entered so far` : ''} will be deleted.
        </Txt>
        <Btn kind="line" title={`Keep round ${n}`} onPress={onKeep} disabled={busy} style={styles.barBtn} />
        <Btn kind="red" title={`Delete round ${n}`} onPress={onUndo} disabled={busy} style={styles.barBtn} />
      </>,
    );
  }
  return wrap(
    <>
      <Btn kind="line" title="Undo pairings" onPress={onAskUndo} disabled={busy} style={styles.barBtn} />
      <Btn
        kind="red"
        title={`Complete round ${n}`}
        onPress={onComplete}
        disabled={busy || miss.length > 0}
        accessibilityLabel={miss.length ? `Complete round ${n}, still missing board${miss.length > 1 ? 's' : ''} ${miss.join(', ')}` : `Complete round ${n}`}
        style={styles.barBtn}
      />
    </>,
  );
}

// ---- Before round 1 ----
export function BeforeRound1({ m, manage, error, busy, onPair, onRegister }) {
  const { c } = useTheme();
  const n = m.players.filter(isActivePlayer).length;
  const boards = Math.floor(n / 2);
  let text;
  if (n < 2) text = `${n === 1 ? 'One player is' : 'No players are'} registered. At least two are needed to pair a round.`;
  else if (manage) text = `${n} players are registered, so there will be ${boards} boards and ${n % 2 ? 'one bye' : 'no bye'}. You can still add players before you pair.`;
  else text = `${n} players are registered. The pairings appear here once the arbiter pairs the round.`;
  return (
    <View style={[styles.pre, { borderColor: c.edge }]}>
      <View style={styles.preBoard} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: 24 }, (_, i) => (
          <View key={i} style={[styles.preCell, { backgroundColor: (Math.floor(i / 8) + i) % 2 ? c.ink : c.sf }]} />
        ))}
      </View>
      <View style={[styles.preCard, { backgroundColor: c.red }]}>
        <Txt accessibilityRole="header" style={[styles.preH, { color: c.onRed }]}>Round 1 is not paired yet</Txt>
        <Txt style={{ color: c.onRed, fontSize: 17, lineHeight: 24 }}>{text}</Txt>
        {error ? <Txt style={[styles.errOnRed, { backgroundColor: c.onRed, color: c.red }]}>{error}</Txt> : null}
        {manage ? (
          <View style={styles.preActs}>
            {n >= 2 ? <Btn kind="ink" title="Pair round 1" onPress={onPair} disabled={busy} style={{ backgroundColor: '#131413' }} textStyle={{ color: '#FFFFFF' }} /> : null}
            <Btn kind="line" title="Register player" onPress={onRegister} style={{ borderColor: c.onRed }} textStyle={{ color: c.onRed }} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  padX: { paddingHorizontal: 16 },
  prow: { flexDirection: 'row', height: 70, borderBottomWidth: 1, borderBottomColor: '#7A7F7A' },
  half: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12 },
  who: { fontSize: 16, lineHeight: 18 },
  sub: { fontSize: 13, lineHeight: 17 },
  dig: { fontFamily: Fonts.bold, fontSize: 38, lineHeight: 40 },
  bye: { padding: 16, fontSize: 15 },
  phRound: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, paddingTop: 6 },
  phH1: { fontFamily: Fonts.extrabold, fontSize: 34, lineHeight: 36, letterSpacing: -1 },
  progLine: { marginTop: 14, height: 8 },
  rcard: { flexDirection: 'row', borderWidth: 1 },
  rcNo: { width: 34, alignItems: 'center', justifyContent: 'center' },
  rcBg: { ...StyleSheet.absoluteFillObject, flexDirection: 'row' },
  names: { flexDirection: 'row' },
  rcName: { flex: 1, paddingTop: 11, paddingBottom: 9, paddingHorizontal: 10, fontFamily: Fonts.bold, fontSize: 16, lineHeight: 18 },
  res: { flexDirection: 'row', gap: 6, paddingHorizontal: 10, paddingBottom: 11 },
  resBtn: { flex: 1, height: 48, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  resText: { fontFamily: Fonts.bold, fontSize: 18 },
  ffWrap: { alignItems: 'flex-end', paddingHorizontal: 10, paddingBottom: 10 },
  ff: { height: 34, paddingHorizontal: 10, borderWidth: 1, borderColor: '#7A7F7A', justifyContent: 'center', minWidth: 110 },
  ffOn: { backgroundColor: '#131413', borderColor: '#FFFFFF' },
  ffText: { fontFamily: Fonts.semibold, fontSize: 14 },
  ffMenu: { marginTop: 6, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#131413', alignSelf: 'stretch', marginLeft: '35%' },
  ffItem: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16, borderTopWidth: 2 },
  barText: { width: '100%', fontSize: 15, lineHeight: 21 },
  barBtn: { flex: 1, paddingHorizontal: 10 },
  pre: { marginHorizontal: 16, borderWidth: 2 },
  preBoard: { flexDirection: 'row', flexWrap: 'wrap' },
  preCell: { width: '12.5%', aspectRatio: 1 },
  preCard: { padding: 20, gap: 14 },
  preH: { fontFamily: Fonts.extrabold, fontSize: 32, lineHeight: 33, letterSpacing: -1 },
  errOnRed: { fontFamily: Fonts.bold, paddingVertical: 10, paddingHorizontal: 12 },
  preActs: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8 },
});
