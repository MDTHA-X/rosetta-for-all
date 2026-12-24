// client/src/components/Header.js
// Phone header: the logo (or a back link inside a tournament), the theme switch,
// and either the arbiter login or the signed-in account.
import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Fonts } from '../constants/theme';
import { initials } from '../utils/chess';
import { useTheme, useNav, Logo, Btn, IconBtn, ThemeIcon, BackIcon } from './ui';

export default function Header({ user, back }) {
  const { c, toggle } = useTheme();
  const nav = useNav();

  return (
    <View style={[styles.bar, { backgroundColor: c.bg }]}>
      {back ? (
        <Pressable onPress={nav.back} accessibilityRole="link" accessibilityLabel={`Back to ${back}`} style={styles.brand} hitSlop={6}>
          <BackIcon color={c.ink} />
          <Text style={[styles.backText, { color: c.ink }]}>{back}</Text>
        </Pressable>
      ) : (
        <Pressable onPress={() => nav.reset({ name: 'tournaments' })} accessibilityRole="link" accessibilityLabel="Rosetta For All, all tournaments" style={styles.brand}>
          <Logo size={24} />
          <Text style={[styles.brandText, { color: c.ink }]}>Rosetta For All</Text>
        </Pressable>
      )}

      <View style={styles.acct}>
        <IconBtn onPress={toggle} label="Switch between light and dark">
          <ThemeIcon color={c.ink} />
        </IconBtn>
        {user ? (
          <Pressable
            onPress={() => nav.go({ name: 'password' })}
            accessibilityRole="button"
            accessibilityLabel={`${user.username}, account and password`}
            style={styles.me}
          >
            <View style={[styles.avatar, { backgroundColor: c.ink }]}>
              <Text style={[styles.avatarText, { color: c.bg }]}>{initials(user.username)}</Text>
            </View>
          </Pressable>
        ) : (
          <Btn kind="ink" title="Arbiter login" onPress={() => nav.go({ name: 'login' })} style={styles.login} textStyle={{ fontSize: 15 }} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6, minHeight: 60 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  brandText: { fontFamily: Fonts.bold, fontSize: 17, letterSpacing: -0.2 },
  backText: { fontFamily: Fonts.bold, fontSize: 17 },
  acct: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  me: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: Fonts.extrabold, fontSize: 14 },
  login: { minHeight: 40, paddingHorizontal: 14 },
});
