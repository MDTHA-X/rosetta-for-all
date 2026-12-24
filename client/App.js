// client/App.js
// A small stack router: go() opens a screen, back() returns, replace() swaps the top one
// (used for the tournament tabs, so Back always leaves the tournament).
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { SafeAreaView, StatusBar, View, StyleSheet, BackHandler, useColorScheme } from 'react-native';
import Header from './src/components/Header';
import { ThemeContext, NavContext } from './src/components/ui';
import TournamentsScreen from './src/screens/TournamentsScreen';
import TournamentDetailScreen from './src/screens/TournamentDetailScreen';
import PlayerScreen from './src/screens/PlayerScreen';
import LoginScreen from './src/screens/LoginScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import ChangePasswordScreen from './src/screens/ChangePasswordScreen';
import AdminsScreen from './src/screens/AdminsScreen';
import NewTournamentScreen from './src/screens/NewTournamentScreen';
import { AuthService } from './src/services/authService';
import { Colors } from './src/constants/theme';

const TAB_LABEL = { pairings: 'Pairings', standings: 'Standings', players: 'Players' };

// What the back link says: the screen it goes back to.
function backLabel(stack) {
  const prev = stack[stack.length - 2];
  if (!prev) return null;
  if (prev.name === 'tournaments') return 'Tournaments';
  if (prev.name === 'tournament') return TAB_LABEL[prev.tab] || 'Tournament';
  if (prev.name === 'player') return 'Player';
  if (prev.name === 'admins') return 'Admins';
  if (prev.name === 'password') return 'Account';
  return 'Back';
}

export default function App() {
  const scheme = useColorScheme();
  const [mode, setMode] = useState(scheme === 'dark' ? 'dark' : 'light');
  const [user, setUser] = useState(null);
  const [stack, setStack] = useState([{ name: 'tournaments' }]);

  // Restore the session, if the stored token is still good.
  useEffect(() => {
    AuthService.getCurrentUser()
      .then((res) => {
        if (res && res.logged_in) setUser({ id: res.id, username: res.username, is_super: !!res.is_super });
      })
      .catch(() => {});
  }, []);

  const nav = useMemo(() => ({
    go: (r) => setStack((s) => [...s, r]),
    replace: (r) => setStack((s) => [...s.slice(0, -1), r]),
    back: () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)),
    reset: (r) => setStack([r]),
  }), []);

  // Android's back button walks the stack before leaving the app.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 1) { nav.back(); return true; }
      return false;
    });
    return () => sub.remove();
  }, [stack.length, nav]);

  const logout = useCallback(async () => {
    await AuthService.logout();
    setUser(null);
    nav.reset({ name: 'tournaments' });
  }, [nav]);

  const theme = useMemo(() => ({
    mode,
    c: Colors[mode],
    toggle: () => setMode((m) => (m === 'dark' ? 'light' : 'dark')),
  }), [mode]);

  const route = stack[stack.length - 1];
  const c = Colors[mode];
  const props = { route, user, theme: mode };
  const key = `${route.name}:${route.id || ''}:${route.pid || ''}`;

  let screen;
  switch (route.name) {
    case 'tournament': screen = <TournamentDetailScreen key={key} {...props} />; break;
    case 'player': screen = <PlayerScreen key={key} {...props} />; break;
    case 'login':
      screen = (
        <LoginScreen
          {...props}
          onLoginSuccess={(u) => {
            setUser({ id: u.id, username: u.username, is_super: !!u.is_super });
            nav.back(); // back to wherever the login was opened from
          }}
        />
      );
      break;
    case 'register':
      screen = <RegisterScreen {...props} onLoggedIn={(u) => setUser({ id: u.id, username: u.username, is_super: !!u.is_super })} />;
      break;
    case 'password': screen = <ChangePasswordScreen {...props} onLogout={logout} />; break;
    case 'admins': screen = <AdminsScreen {...props} />; break;
    case 'tform': screen = <NewTournamentScreen key={key} {...props} />; break;
    default: screen = <TournamentsScreen {...props} />;
  }

  // Login and change password are full-screen splits with their own header line.
  const bare = route.name === 'login' || route.name === 'register';
  const navValue = useMemo(() => ({ ...nav, route, stack }), [nav, route, stack]);

  return (
    <ThemeContext.Provider value={theme}>
      <NavContext.Provider value={navValue}>
        <SafeAreaView style={[styles.root, { backgroundColor: c.bg }]}>
          <StatusBar barStyle={mode === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={c.bg} />
          {bare ? null : <Header user={user} back={stack.length > 1 ? backLabel(stack) : null} />}
          <View style={styles.body}>{screen}</View>
        </SafeAreaView>
      </NavContext.Provider>
    </ThemeContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  body: { flex: 1 },
});
