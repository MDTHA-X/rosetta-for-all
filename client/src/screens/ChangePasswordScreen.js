// client/src/screens/ChangePasswordScreen.js
// The account page on a phone: change the password, open Admins (super admins), or log out.
import React, { useState } from 'react';
import { View, ScrollView, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { AuthService } from '../services/authService';
import Piece from '../components/Piece';
import { useTheme, useNav, Txt, H1, Btn, Field, LinkBtn, ErrorText, Notice } from '../components/ui';
import { Fonts } from '../constants/theme';

export default function ChangePasswordScreen({ user, onLogout }) {
  const { c } = useTheme();
  const nav = useNav();
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [again, setAgain] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [ok, setOk] = useState(false);

  if (!user) {
    return (
      <View style={{ padding: 16, gap: 14 }}>
        <Txt>Log in to change your password.</Txt>
        <Btn kind="red" title="Arbiter login" onPress={() => nav.replace({ name: 'login' })} style={{ alignSelf: 'flex-start' }} />
      </View>
    );
  }

  const match = !again ? 'Type it once more.' : b === again ? 'The two passwords match.' : 'These don’t match yet.';

  const save = async () => {
    setOk(false);
    if (!a || !b || !again) { setError('Fill in all three fields.'); return; }
    if (b.length < 8) { setError('Use at least 8 characters for the new password.'); return; }
    if (b !== again) { setError('The new passwords don’t match.'); return; }
    setError(null);
    setSending(true);
    try {
      await AuthService.changePassword(a, b, again);
    } catch (e) {
      setSending(false);
      setError(e.status === 400 && /incorrect/i.test(e.message) ? 'Your current password is not right.' : e.message);
      return;
    }
    setSending(false);
    setA(''); setB(''); setAgain('');
    setOk(true);
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View style={styles.form}>
          <View>
            <H1 style={styles.h1}>Change password</H1>
            <Txt mute style={styles.intro}>For the account {user.username}.</Txt>
          </View>
          {ok ? <Notice>Your password is changed.</Notice> : null}
          <ErrorText>{error}</ErrorText>
          <Field label="Current password" value={a} onChangeText={(v) => { setA(v); setOk(false); }} secureTextEntry autoCapitalize="none" autoComplete="password" textContentType="password" />
          <Field label="New password" hint="At least 8 characters." value={b} onChangeText={setB} secureTextEntry autoCapitalize="none" autoComplete="password-new" textContentType="newPassword" />
          <Field label="New password again" value={again} onChangeText={setAgain} secureTextEntry autoCapitalize="none" autoComplete="password-new" textContentType="newPassword" hint={match} onSubmitEditing={save} />
          <View style={styles.actions}>
            <Btn kind="red" title={sending ? 'Saving…' : 'Save password'} onPress={save} disabled={sending} style={{ minHeight: 54 }} />
            <Btn kind="line" title="Cancel" onPress={nav.back} style={{ minHeight: 54 }} />
          </View>
          <View style={{ gap: 4 }}>
            {user.is_super ? <LinkBtn title="Admins and arbiters" onPress={() => nav.go({ name: 'admins' })} /> : null}
            <LinkBtn title={`Log out of ${user.username}`} onPress={onLogout} />
          </View>
        </View>
        <Piece kind="rook" height={240} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  form: { flex: 1, padding: 16, gap: 22 },
  h1: { fontFamily: Fonts.extrabold, fontSize: 36, lineHeight: 38, letterSpacing: -1.1 },
  intro: { marginTop: 14, fontSize: 17 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
