// client/src/screens/NewTournamentScreen.js
// New tournament and Edit tournament: the form, then a dark preview of how it will look.
import React, { useState, useEffect } from 'react';
import { View, ScrollView, Pressable, ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { TournamentService } from '../services/tournamentService';
import { RoundService } from '../services/roundService';
import { useTheme, useNav, Txt, H1, Btn, Field, Seg, ErrorText } from '../components/ui';
import { Fonts } from '../constants/theme';
import { category, typeLabel, slugify } from '../utils/chess';

const PRESETS = ['3+2', '5+3', '10+5', '15+10', '90+30'];
const MAX_ROUNDS = 11;

export default function NewTournamentScreen({ route, user }) {
  const { c } = useTheme();
  const nav = useNav();
  const editing = !!route.id;
  const [t, setT] = useState(null);
  const [played, setPlayed] = useState(0);
  const [loadError, setLoadError] = useState(null);
  const [f, setF] = useState({ name: '', slug: '', tc: '15+10', rounds: 7, type: 'open', status: 'active', slugTouched: false });
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!editing) return;
    Promise.all([TournamentService.getById(route.id), RoundService.getByTournament(route.id)])
      .then(([tt, d]) => {
        const rounds = d.rounds || (Array.isArray(d) ? d : []);
        setT(tt);
        setPlayed(rounds.length);
        setF({ name: tt.name, slug: tt.slug || '', tc: tt.time_control || '10+5', rounds: Number(tt.rounds_count) || 7, type: tt.type || 'open', status: tt.status || 'active', slugTouched: true });
      })
      .catch((e) => setLoadError(e.message));
  }, [editing, route.id]);

  if (!user || (!editing && !user.is_super)) {
    return (
      <View style={{ padding: 16, gap: 14 }}>
        <Txt>{user ? 'Only super admins can create tournaments.' : 'Log in to create or edit a tournament.'}</Txt>
        {user ? null : <Btn kind="red" title="Arbiter login" onPress={() => nav.replace({ name: 'login' })} style={{ alignSelf: 'flex-start' }} />}
      </View>
    );
  }
  if (editing && !t) {
    return <View style={styles.center}>{loadError ? <ErrorText>{loadError}</ErrorText> : <ActivityIndicator color={c.ink} />}</View>;
  }
  if (editing && !(user.is_super || t.can_manage)) {
    return <View style={{ padding: 16 }}><ErrorText>Only the tournament’s arbiters can edit it.</ErrorText></View>;
  }

  const set = (patch) => { setF((x) => ({ ...x, ...patch })); setError(null); };
  const minRounds = Math.max(1, played);
  const cat = category(f.tc);

  const save = async () => {
    if (!f.name.trim() || !f.slug.trim()) { setError('Give the tournament a name and a link.'); return; }
    if (!/^\d+\+\d+$/.test(f.tc.trim())) { setError('Write the time control as minutes+seconds, for example 15+10.'); return; }
    setError(null);
    setSending(true);
    try {
      if (editing) {
        await TournamentService.update(t.id, { name: f.name.trim(), time_control: f.tc.trim(), rounds_count: f.rounds, status: f.status });
        nav.replace({ name: 'tournament', id: t.id, tab: 'pairings' });
      } else {
        const created = await TournamentService.create({ name: f.name.trim(), slug: slugify(f.slug), time_control: f.tc.trim(), rounds_count: f.rounds, type: f.type });
        nav.replace({ name: 'tournament', id: created.id, tab: 'pairings' });
      }
    } catch (e) {
      setSending(false);
      setError(/slug already exists/i.test(e.message) ? 'Another tournament already uses that link. Change it a little.' : e.message);
    }
  };

  const stepBtn = (label, aria, onPress, disabled) => (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={aria} style={({ pressed }) => [styles.step, pressed && { backgroundColor: c.line }, disabled && { opacity: 0.4 }]}>
      <Txt style={{ fontSize: 24 }}>{label}</Txt>
    </Pressable>
  );

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled">
        <View style={styles.form}>
          <H1 style={styles.h1}>{editing ? 'Edit tournament' : 'New tournament'}</H1>
          <ErrorText>{error}</ErrorText>
          <Field label="Name" value={f.name} onChangeText={(v) => set({ name: v, slug: f.slugTouched ? f.slug : slugify(v) })} autoCorrect={false} />
          <Field
            label="Link"
            value={f.slug}
            editable={!editing}
            onChangeText={(v) => set({ slug: v || slugify(f.name), slugTouched: !!v })}
            autoCapitalize="none"
            autoCorrect={false}
            hint={editing ? 'The link stays the same once a tournament exists.' : 'Filled in from the name. It has to be unique.'}
            inputStyle={editing ? { color: c.mute } : null}
          />
          <View>
            <Field label="Time control" value={f.tc} onChangeText={(v) => set({ tc: v })} autoCapitalize="none" autoCorrect={false} keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'default'} />
            <View style={styles.presets}>
              {PRESETS.map((p) => {
                const on = f.tc === p;
                return (
                  <Pressable key={p} onPress={() => set({ tc: p })} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.preset, { borderColor: on ? c.ink : c.line, backgroundColor: on ? c.ink : 'transparent' }]}>
                    <Txt style={{ fontFamily: Fonts.semibold, color: on ? c.bg : c.ink }}>{p}</Txt>
                  </Pressable>
                );
              })}
            </View>
            <Txt mute style={{ marginTop: 8, fontSize: 15 }}>Minutes, plus seconds added per move.</Txt>
          </View>
          <View>
            <Txt style={styles.lbl}>Rounds</Txt>
            <View style={[styles.stepper, { borderColor: c.ink }]}>
              {stepBtn('−', 'One round fewer', () => set({ rounds: Math.max(minRounds, f.rounds - 1) }), f.rounds <= minRounds)}
              <Txt style={styles.count} accessibilityLiveRegion="polite">{f.rounds}</Txt>
              {stepBtn('+', 'One round more', () => set({ rounds: Math.min(MAX_ROUNDS, f.rounds + 1) }), f.rounds >= MAX_ROUNDS)}
            </View>
            {editing && played ? <Txt mute style={{ marginTop: 8, fontSize: 15 }}>{played} {played === 1 ? 'round is' : 'rounds are'} already paired.</Txt> : null}
          </View>
          <View>
            <Txt style={styles.lbl}>Who can play</Txt>
            <Seg full label="Who can play" value={f.type} disabled={editing} onChange={(v) => set({ type: v })} options={[{ k: 'open', label: 'Open' }, { k: 'intradept', label: 'Department' }]} />
            {editing ? <Txt mute style={{ marginTop: 8, fontSize: 15 }}>Set when the tournament is created.</Txt> : null}
          </View>
          {editing ? (
            <View>
              <Txt style={styles.lbl}>Status</Txt>
              <Seg full label="Status" value={f.status} onChange={(v) => set({ status: v })} options={[{ k: 'active', label: 'Active' }, { k: 'completed', label: 'Completed' }]} />
            </View>
          ) : null}
          <View style={styles.actions}>
            <Btn kind="red" title={editing ? 'Save changes' : 'Create tournament'} onPress={save} disabled={sending} />
            <Btn kind="line" title="Cancel" onPress={nav.back} />
          </View>
        </View>

        <View style={styles.preview} accessibilityLabel="Preview">
          <View>
            <Txt style={[styles.k, { marginBottom: 18 }]}>How it will look</Txt>
            <Txt style={styles.pName}>{f.name.trim() || 'Untitled tournament'}</Txt>
            <Txt style={styles.pm}>
              <Txt style={styles.pmStrong}>{f.tc}</Txt> {cat}{'   '}<Txt style={styles.pmStrong}>{f.rounds}</Txt> rounds{'   '}{typeLabel(f.type)}
            </Txt>
          </View>
          <View>
            <View style={styles.sqs} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {Array.from({ length: f.rounds }, (_, i) => (
                <View key={i} style={[styles.sq, i % 2 === 0 && { backgroundColor: '#FFFFFF' }]}>
                  <Txt style={[styles.sqText, { color: i % 2 === 0 ? '#131413' : '#FFFFFF' }]}>{i + 1}</Txt>
                </View>
              ))}
            </View>
            <Txt style={[styles.k, { marginTop: 20 }]}>
              {f.rounds} {f.rounds === 1 ? 'round is' : 'rounds are'} enough for up to <Txt style={{ color: '#FFFFFF', fontFamily: Fonts.bold }}>{2 ** f.rounds} players</Txt> to end with at most one perfect score.
            </Txt>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  form: { padding: 16, gap: 24 },
  h1: { fontFamily: Fonts.extrabold, fontSize: 36, lineHeight: 38, letterSpacing: -1.1 },
  lbl: { fontFamily: Fonts.semibold, fontSize: 15, marginBottom: 8 },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  preset: { height: 48, paddingHorizontal: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, alignSelf: 'flex-start' },
  step: { width: 56, height: 49, alignItems: 'center', justifyContent: 'center' },
  count: { minWidth: 48, textAlign: 'center', fontFamily: Fonts.bold, fontSize: 22 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  preview: { backgroundColor: '#131413', paddingVertical: 28, paddingHorizontal: 16, gap: 48 },
  k: { color: '#B2B6B1', fontSize: 15, lineHeight: 21 },
  pName: { color: '#FFFFFF', fontFamily: Fonts.extrabold, fontSize: 36, lineHeight: 38, letterSpacing: -1.1 },
  pm: { color: '#B2B6B1', marginTop: 14 },
  pmStrong: { color: '#FFFFFF', fontFamily: Fonts.bold },
  sqs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  sq: { width: 48, height: 48, borderWidth: 2, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  sqText: { fontFamily: Fonts.bold, fontSize: 22 },
});
