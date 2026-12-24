// client/src/screens/LoginScreen.js
// Arbiter login. Nothing is prefilled. After ten tries in three minutes the server refuses,
// and a clock counts down until the next try is allowed.
import React, { useState, useEffect } from 'react';
import { View, ScrollView, Pressable, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { AuthService } from '../services/authService';
import Piece from '../components/Piece';
import { useTheme, useNav, Txt, H1, Btn, Field, LinkBtn, Logo, IconBtn, ThemeIcon, ErrorText } from '../components/ui';
import { Fonts } from '../constants/theme';

const WAIT_KEY = 'rosetta_login_wait_until';
let waitUntil = 0; // kept for the whole session, so leaving and reopening the screen keeps the clock

function readWait() {
  try {
    if (typeof localStorage !== 'undefined') waitUntil = Math.max(waitUntil, Number(localStorage.getItem(WAIT_KEY)) || 0);
  } catch (e) {}
  return Math.max(0, Math.ceil((waitUntil - Date.now()) / 1000));
}
function setWait(seconds) {
  waitUntil = Date.now() + seconds * 1000;
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(WAIT_KEY, String(waitUntil)); } catch (e) {}
}
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function LoginScreen({ onLoginSuccess }) {
  const { c, toggle } = useTheme();
  const nav = useNav();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [left, setLeft] = useState(readWait());

  // Tick the clock while the server is making us wait.
  useEffect(() => {
    if (!left) return undefined;
    const id = setInterval(() => setLeft(readWait()), 1000);
    return () => clearInterval(id);
  }, [left > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const login = async () => {
    if (!username.trim() || !password) { setError('Enter your username (or email) and your password.'); return; }
    if (readWait()) return;
    setError(null);
    setSending(true);
    try {
      const res = await AuthService.login(username.trim(), password);
      setSending(false);
      onLoginSuccess(res.user);
    } catch (e) {
      setSending(false);
      setPassword('');
      if (e.status === 429) { setWait(e.retryAfter); setLeft(readWait()); }
      else setError(e.status === 401 ? 'That username or email and password don’t match.' : e.message);
    }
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

          <View>
            <H1 style={styles.h1}>Arbiter login</H1>
            <Txt mute style={styles.intro}>Pair rounds, enter results and manage your tournaments. Anyone can follow results without logging in.</Txt>
          </View>

          {left ? (
            <View style={[styles.limit, { backgroundColor: c.ink }]} accessibilityLiveRegion="assertive">
              <Txt style={[styles.clock, { color: c.bg }]} accessibilityLabel={`${Math.floor(left / 60)} minutes ${left % 60} seconds left`}>{clock(left)}</Txt>
              <Txt style={{ flex: 1, color: c.bg, lineHeight: 22 }}>
                <Txt style={{ color: c.bg, fontFamily: Fonts.bold }}>Too many tries. </Txt>
                Ten logins are allowed every 3 minutes. Wait for the clock, then try again.
              </Txt>
            </View>
          ) : (
            <ErrorText>{error}</ErrorText>
          )}

          <Field
            label="Username or email"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            textContentType="username"
            returnKeyType="next"
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!show}
            autoCapitalize="none"
            autoComplete="password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={login}
            right={(
              <Pressable onPress={() => setShow((x) => !x)} accessibilityRole="button" accessibilityLabel={show ? 'Hide password' : 'Show password'} style={styles.show}>
                <Txt style={{ fontFamily: Fonts.semibold, textDecorationLine: 'underline' }}>{show ? 'Hide' : 'Show'}</Txt>
              </Pressable>
            )}
          />
          <Btn kind="red" title={sending ? 'Logging in…' : 'Log in'} onPress={login} disabled={!!left || sending} full style={{ minHeight: 54 }} />
          <View style={{ gap: 4 }}>
            <LinkBtn title="No account yet? Create one" onPress={() => nav.replace({ name: 'register' })} />
            <LinkBtn title="Back to tournaments" onPress={nav.back} />
          </View>
        </View>
        <Piece kind="king" height={240} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  form: { flex: 1, padding: 16, gap: 22 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  h1: { fontFamily: Fonts.extrabold, fontSize: 36, lineHeight: 38, letterSpacing: -1.1 },
  intro: { marginTop: 14, fontSize: 17, lineHeight: 24 },
  limit: { flexDirection: 'row', alignItems: 'center', gap: 20, paddingVertical: 18, paddingHorizontal: 20 },
  clock: { fontFamily: Fonts.bold, fontSize: 48, lineHeight: 50 },
  show: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
});
