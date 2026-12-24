// client/src/components/TournamentCard.js
// One tournament in the list: name, time control and progress. Super admins can edit or delete it.
import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Fonts } from '../constants/theme';
import { progressLabel } from '../utils/chess';
import { useTheme, Txt, Btn } from './ui';

export default function TournamentCard({ tournament: t, rounds, isSuper, asking, onSelect, onEdit, onAskDelete, onDelete, onKeep }) {
  const { c } = useTheme();
  const label = progressLabel(t, rounds);
  const lower = label.charAt(0).toLowerCase() + label.slice(1);
  return (
    <View style={[styles.row, { borderBottomColor: c.line }]}>
      <Pressable onPress={onSelect} accessibilityRole="link" accessibilityLabel={`${t.name}, ${t.time_control}, ${lower}`} style={({ pressed }) => [styles.main, pressed && { opacity: 0.7 }]}>
        <Txt style={styles.name}>{t.name}</Txt>
        <Txt mute style={styles.sub}>{t.time_control}, {lower}</Txt>
      </Pressable>
      {isSuper ? (
        asking ? (
          <View style={styles.ask}>
            <Btn kind="red" small title={`Delete ${t.name}`} onPress={onDelete} />
            <Btn kind="line" small title="Keep" onPress={onKeep} />
          </View>
        ) : (
          <View style={styles.act}>
            <Btn kind="ghost" title="Edit" onPress={onEdit} accessibilityLabel={`Edit ${t.name}`} style={{ marginLeft: -12 }} />
            <Btn kind="danger" title="Delete" onPress={onAskDelete} accessibilityLabel={`Delete ${t.name}`} />
          </View>
        )
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: 11, borderBottomWidth: 1 },
  main: { minHeight: 44, justifyContent: 'center' },
  name: { fontFamily: Fonts.bold, fontSize: 17, lineHeight: 22 },
  sub: { fontSize: 15, lineHeight: 20 },
  act: { flexDirection: 'row', marginTop: 4 },
  ask: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
});
