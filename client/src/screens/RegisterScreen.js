// client/src/screens/RegisterScreen.js
// Sign-up for arbiters. A new account can't change anything until a super admin gives it a
// tournament, so the screen says so once the account exists.
import React, { useState } from 'react';
import { View, ScrollView, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { AuthService } from '../services/authService';
import Piece from '../components/Piece';
import { useTheme, useNav, Txt, H1, Btn, Field, LinkBtn, Logo, IconBtn, ThemeIcon, ErrorText, Notice } from '../components/ui';
import { Fonts } from '../constants/theme';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterScreen({ onLoggedIn }) {
  const { c, toggle } = useTheme();
  const nav = useNav();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(null); // { username, loggedIn }

  const match = !again ? 'Type it once more.' : password === again ? 'The two passwords match.' : 'These don’t match yet.';

  const submit = async () => {
    const fe = {};
    if (!name.trim()) fe.name = 'Enter your name.';
    if (!EMAIL.test(email.trim())) fe.email = 'Enter an email address, like name@example.com.';
    if (password.length < 8) fe.password = 'Use at least 8 characters.';
    if (password !== again) fe.confirm = 'The two passwords don’t match.';
    setFieldErrors(fe);
    if (Object.keys(fe).length) { setError('Check the fields marked below.'); return; }
    setError(null);
    setSending(true);
    let created;
    try {
      created = await AuthService.register({ name: name.trim(), email: email.trim(), password, confirm_password: again });
    } catch (e) {
      setSending(false);
      const errs = (e.data && e.data.errors) || {};
      if (e.status === 409 && !errs.email) errs.email = e.message;
      setFieldErrors(errs);
      setError(e.status === 429 ? 'Too many sign-ups from this network. Try again in an hour.' : e.message);
      return;
    }
    // Log straight in. If the login limit is in the way, the account still exists.
    let loggedIn = false;
    try {
      const res = await AuthService.login(email.trim(), password);
      onLoggedIn(res.user);
      loggedIn = true;
    } catch (e) { /* they can log in from the button below */ }
    setSending(false);
    setDone({ username: created.user ? created.user.username : email.trim(), loggedIn });
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View style={styles.form}>
          <View style={styles.top}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Logo />
              <Txt style={{ fontFamily: Fonts.bold, fontSize: 17 }}>Rosetta For All</Txt>
            </View>
            <IconBtn onPress={toggle} label="Switch between light and dark"><ThemeIcon color={c.ink} /></IconBtn>
          </View>

          {done ? (
            <>
              <View>
                <H1 style={styles.h1}>You’re in</H1>
                <Txt mute style={styles.intro}>Your account {done.username} is ready{done.loggedIn ? ' and you’re logged in' : ''}.</Txt>
              </View>
              <Notice>A super admin has to give you a tournament before you can pair rounds or enter results. Until then you can follow every tournament like anyone else.</Notice>
              {done.loggedIn
                ? <Btn kind="red" title="Go to tournaments" onPress={() => nav.reset({ name: 'tournaments' })} full style={{ minHeight: 54 }} />
                : <Btn kind="red" title="Log in" onPress={() => nav.replace({ name: 'login' })} full style={{ minHeight: 54 }} />}
            </>
          ) : (
            <>
              <View>
                <H1 style={styles.h1}>Create an account</H1>
                <Txt mute style={styles.intro}>For arbiters. Once a super admin gives you a tournament, you can pair its rounds and enter results.</Txt>
              </View>
              <ErrorText>{error}</ErrorText>
              <Field label="Name" value={name} onChangeText={setName} error={fieldErrors.name} hint={fieldErrors.name ? undefined : 'Shown to the super admins.'} autoComplete="name" textContentType="name" returnKeyType="next" />
              <Field label="Email" value={email} onChangeText={setEmail} error={fieldErrors.email} hint={fieldErrors.email ? undefined : 'You log in with this.'} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" returnKeyType="next" />
              <Field label="Password" value={password} onChangeText={setPassword} error={fieldErrors.password} hint={fieldErrors.password ? undefined : 'At least 8 characters.'} secureTextEntry autoCapitalize="none" autoComplete="password-new" textContentType="newPassword" returnKeyType="next" />
              <Field label="Password again" value={again} onChangeText={setAgain} error={fieldErrors.confirm} hint={fieldErrors.confirm ? undefined : match} secureTextEntry autoCapitalize="none" autoComplete="password-new" textContentType="newPassword" returnKeyType="go" onSubmitEditing={submit} />
              <Btn kind="red" title={sending ? 'Creating…' : 'Create account'} onPress={submit} disabled={sending} full style={{ minHeight: 54 }} />
              <View style={{ gap: 4 }}>
                <LinkBtn title="Already have an account? Log in" onPress={() => nav.replace({ name: 'login' })} />
                <LinkBtn title="Back to tournaments" onPress={nav.back} />
              </View>
            </>
          )}
        </View>
        <Piece kind="rook" height={240} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  form: { flex: 1, padding: 16, gap: 22 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  h1: { fontFamily: Fonts.extrabold, fontSize: 36, lineHeight: 38, letterSpacing: -1.1 },
  intro: { marginTop: 14, fontSize: 17, lineHeight: 24 },
});
