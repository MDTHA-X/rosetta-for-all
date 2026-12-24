// client/src/screens/AdminsScreen.js
// Admins and arbiters (super admins only): every account, the tournaments each arbiter runs,
// and a box to add an account.
import React, { useState, useEffect, useCallback } from 'react';
import { View, ScrollView, Pressable, ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { AuthService } from '../services/authService';
import { TournamentService } from '../services/tournamentService';
import { useTheme, Txt, H1, H2, Btn, Field, Toggle, ErrorText, CloseIcon } from '../components/ui';
import { Fonts } from '../constants/theme';
import { fmtDate } from '../utils/chess';

const isSuper = (a) => !!Number(a.is_super);

function AdminRow({ a, me, tournaments, asking, rowError, onAsk, onKeep, onDelete, onAssign, onUnassign }) {
  const { c } = useTheme();
  const [giving, setGiving] = useState(false);
  const mine = a.tournaments || [];
  const free = tournaments.filter((t) => !mine.some((x) => x.id === t.id));
  return (
    <View style={[styles.ad, { borderBottomColor: c.line }]}>
      <View>
        <Txt style={styles.name}>{a.username}</Txt>
        {a.name || a.email ? <Txt mute>{[a.name, a.email].filter(Boolean).join(' · ')}</Txt> : null}
        <View style={styles.meta}>
          <View style={[styles.role, { borderColor: c.ink }, isSuper(a) && { backgroundColor: c.ink }]}>
            <Txt style={{ fontFamily: Fonts.semibold, fontSize: 14, color: isSuper(a) ? c.bg : c.ink }}>{isSuper(a) ? 'Super admin' : 'Arbiter'}</Txt>
          </View>
          {a.created_at ? <Txt mute>since {fmtDate(a.created_at)}</Txt> : null}
        </View>
      </View>

      <View style={styles.ts}>
        {isSuper(a) ? (
          <Txt mute>All tournaments</Txt>
        ) : (
          <>
            {mine.length ? null : <Txt mute>No tournaments yet</Txt>}
            {mine.map((t) => (
              <View key={t.id} style={[styles.chip, { backgroundColor: c.sf, borderColor: c.line }]}>
                <Txt style={{ fontFamily: Fonts.semibold, flexShrink: 1 }}>{t.name}</Txt>
                <Pressable
                  onPress={() => onUnassign(a, t)}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${a.username} from ${t.name}`}
                  style={({ pressed }) => [styles.chipX, pressed && { backgroundColor: c.line }]}
                >
                  <CloseIcon color={c.ink} size={12} weight={2} />
                </Pressable>
              </View>
            ))}
            {free.length ? (
              <View style={{ alignSelf: 'stretch' }}>
                <Pressable
                  onPress={() => setGiving((g) => !g)}
                  accessibilityRole="button"
                  accessibilityLabel={`Give ${a.username} a tournament`}
                  accessibilityState={{ expanded: giving }}
                  style={({ pressed }) => [styles.give, { borderColor: c.ink }, pressed && { backgroundColor: c.line }]}
                >
                  <Txt style={{ fontFamily: Fonts.semibold }}>Give a tournament</Txt>
                  <Txt style={{ fontFamily: Fonts.semibold }}>{giving ? '−' : '+'}</Txt>
                </Pressable>
                {giving ? (
                  <View style={[styles.menu, { borderColor: c.ink, backgroundColor: c.sf }]}>
                    {free.map((t) => (
                      <Pressable
                        key={t.id}
                        onPress={() => { setGiving(false); onAssign(a, t); }}
                        accessibilityRole="button"
                        style={({ pressed }) => [styles.menuItem, { borderBottomColor: c.line }, pressed && { backgroundColor: c.line }]}
                      >
                        <Txt>{t.name}</Txt>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            ) : null}
          </>
        )}
        {rowError ? <ErrorText>{rowError}</ErrorText> : null}
      </View>

      <View style={styles.doRow}>
        {me ? (
          <Txt mute style={{ paddingVertical: 10 }}>You</Txt>
        ) : asking ? (
          <View style={{ gap: 8, alignSelf: 'stretch' }}>
            <Txt style={{ fontFamily: Fonts.semibold }}>Delete {a.username}?</Txt>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn kind="red" small title="Delete account" onPress={() => onDelete(a)} />
              <Btn kind="line" small title="Keep" onPress={onKeep} />
            </View>
          </View>
        ) : (
          <Btn kind="danger" title="Delete" accessibilityLabel={`Delete ${a.username}`} onPress={() => onAsk(a)} style={{ marginLeft: -12 }} />
        )}
      </View>
    </View>
  );
}

export default function AdminsScreen({ user }) {
  const { c } = useTheme();
  const [m, setM] = useState(null);
  const [error, setError] = useState(null);
  const [asking, setAsking] = useState(null);
  const [rowError, setRowError] = useState(null); // { id, text }
  const [form, setForm] = useState({ username: '', password: '', super: false });
  const [formError, setFormError] = useState(null);
  const [saved, setSaved] = useState(null);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    try {
      const [admins, tournaments] = await Promise.all([AuthService.getAllAdmins(), TournamentService.getAll()]);
      admins.sort((x, y) => Number(y.is_super) - Number(x.is_super) || x.username.localeCompare(y.username));
      setM({ admins, tournaments });
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => { if (user && user.is_super) load(); }, [load, user]);

  if (!user || !user.is_super) {
    return <View style={{ padding: 16 }}><Txt>Only super admins can manage accounts.</Txt></View>;
  }
  if (!m) {
    return <View style={styles.center}>{error ? <ErrorText>{error}</ErrorText> : <ActivityIndicator color={c.ink} />}</View>;
  }

  // Each row action reloads the list, and keeps any refusal next to the row it belongs to.
  const rowAct = async (a, fn) => {
    setRowError(null);
    try { await fn(); } catch (e) { setRowError({ id: a.id, text: e.message }); }
    await load();
  };

  const create = async () => {
    setFormError(null); setSaved(null);
    const username = form.username.trim();
    if (!username || !form.password) { setFormError('Enter a username and a password.'); return; }
    if (form.password.length < 8) { setFormError('Use at least 8 characters for the password.'); return; }
    setSending(true);
    try {
      await AuthService.createAdmin({ username, password: form.password, is_super: form.super });
    } catch (e) {
      setSending(false);
      setFormError(/already exists/i.test(e.message) ? 'That username is taken.' : e.message);
      return;
    }
    setSending(false);
    setForm({ username: '', password: '', super: false });
    await load();
    setSaved(`${username} can log in now.`);
  };

  const n = m.admins.length;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <View>
          <H1 style={styles.h1}>Admins and arbiters</H1>
          <Txt mute style={styles.intro}>Super admins run everything. Arbiters pair rounds and enter results only in the tournaments they are given.</Txt>
        </View>

        <View>
          <H2 style={{ fontSize: 28, lineHeight: 31, marginBottom: 14 }}>{n} {n === 1 ? 'account' : 'accounts'}</H2>
          <View style={{ borderTopWidth: 2, borderTopColor: c.ink }}>
            {m.admins.map((a) => (
              <AdminRow
                key={a.id}
                a={a}
                me={user.id === a.id}
                tournaments={m.tournaments}
                asking={asking === a.id}
                rowError={rowError && rowError.id === a.id ? rowError.text : null}
                onAsk={(x) => { setAsking(x.id); setRowError(null); }}
                onKeep={() => setAsking(null)}
                onDelete={(x) => { setAsking(null); rowAct(x, () => AuthService.deleteAdmin(x.id)); }}
                onAssign={(x, t) => rowAct(x, () => TournamentService.assignAdmin(t.id, x.id))}
                onUnassign={(x, t) => rowAct(x, () => TournamentService.removeAdmin(t.id, x.id))}
              />
            ))}
          </View>
        </View>

        <View style={[styles.addbox, { backgroundColor: c.sf, borderColor: c.ink }]}>
          <H2 style={{ fontSize: 28, lineHeight: 31 }}>Add an account</H2>
          <Field label="Username" onBg value={form.username} onChangeText={(v) => { setForm((f) => ({ ...f, username: v })); setFormError(null); setSaved(null); }} autoCapitalize="none" autoCorrect={false} />
          <Field label="Password" hint="At least 8 characters." onBg value={form.password} onChangeText={(v) => setForm((f) => ({ ...f, password: v }))} secureTextEntry autoCapitalize="none" autoComplete="password-new" textContentType="newPassword" />
          <Toggle
            on={form.super}
            onPress={() => setForm((f) => ({ ...f, super: !f.super }))}
            title="Super admin"
            hint={form.super ? 'Full access, including this page' : 'Arbiter: only the tournaments you give them'}
          />
          <ErrorText>{formError}</ErrorText>
          {saved ? <Txt style={{ fontFamily: Fonts.bold }} accessibilityLiveRegion="polite">{saved}</Txt> : null}
          <Btn kind="red" title="Create account" onPress={create} disabled={sending} full />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  page: { paddingTop: 16, paddingHorizontal: 16, paddingBottom: 32, gap: 36 },
  h1: { fontFamily: Fonts.extrabold, fontSize: 36, lineHeight: 38, letterSpacing: -1.1 },
  intro: { marginTop: 14, fontSize: 17, lineHeight: 24 },
  ad: { paddingVertical: 20, gap: 10, borderBottomWidth: 1 },
  name: { fontFamily: Fonts.bold, fontSize: 20, letterSpacing: -0.2 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 8 },
  role: { paddingHorizontal: 9, paddingVertical: 2, borderWidth: 1.5 },
  ts: { alignItems: 'flex-start', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingLeft: 14, borderWidth: 1, maxWidth: '100%' },
  chipX: { width: 44, height: 42, marginLeft: 6, alignItems: 'center', justifyContent: 'center' },
  give: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', height: 44, paddingHorizontal: 12, borderWidth: 1.5 },
  menu: { borderWidth: 1.5, borderTopWidth: 0 },
  menuItem: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderBottomWidth: 1 },
  doRow: { alignItems: 'flex-start' },
  addbox: { borderWidth: 2, padding: 20, gap: 20 },
});
