// client/src/components/PlayerModal.js
// Register or edit a player. Registering keeps the dialog open and empty for the next player.
import React, { useState, useEffect } from 'react';
import { View, Modal, ScrollView, Pressable, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { PlayerService } from '../services/playerService';
import { Fonts } from '../constants/theme';
import { isActivePlayer } from '../utils/chess';
import { useTheme, Txt, H1, Btn, Field, Seg, Toggle, IconBtn, CloseIcon, ErrorText, Confirm } from './ui';

const TITLES = ['', 'GM', 'IM', 'FM', 'CM', 'WGM', 'WIM', 'WFM', 'WCM'];

const blank = () => ({ name: '', title: '', rating: '1200', batch: '', sex: 'M', active: true });
const fromPlayer = (p) => ({ name: p.name, title: p.title || '', rating: String(p.rating ?? ''), batch: p.batch || '', sex: p.sex || 'M', active: isActivePlayer(p) });

export default function PlayerModal({ visible, player, tournamentId, onClose, onChanged }) {
  const { c } = useTheme();
  const editing = !!player;
  const [f, setF] = useState(blank());
  const [nameError, setNameError] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);

  // Every opening starts fresh.
  useEffect(() => {
    if (!visible) return;
    setF(player ? fromPlayer(player) : blank());
    setNameError(false); setError(null); setSaved(null); setRemoving(false); setBusy(false);
  }, [visible, player]);

  const set = (k) => (v) => { setF((x) => ({ ...x, [k]: v })); if (k === 'name') { setNameError(false); setSaved(null); } };

  const save = async () => {
    setError(null); setSaved(null);
    if (!f.name.trim()) { setNameError(true); return; }
    const rating = f.rating.trim() === '' ? 1200 : Number(f.rating);
    if (!Number.isInteger(rating) || rating < 0 || rating > 3500) { setError('Rating has to be a whole number, for example 1450.'); return; }
    const data = { name: f.name.trim(), title: f.title, rating, batch: f.batch.trim(), sex: f.sex };
    setBusy(true);
    try {
      if (editing) await PlayerService.update(tournamentId, player.id, { ...data, active: f.active ? 1 : 0 });
      else await PlayerService.create(tournamentId, data);
    } catch (e) {
      setBusy(false);
      setError(/already exists/i.test(e.message) ? `${data.name} is already registered in this tournament.` : e.message);
      return;
    }
    setBusy(false);
    await onChanged();
    setSaved(`${data.name} ${editing ? 'is updated.' : 'is registered.'}`);
    if (!editing) setF(blank());
  };

  const remove = async () => {
    setBusy(true);
    try {
      await PlayerService.delete(tournamentId, player.id);
    } catch (e) {
      setBusy(false); setRemoving(false); setError(e.message);
      return;
    }
    setBusy(false);
    await onChanged();
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.overlay, { backgroundColor: c.scrim }]}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View>
            <View style={[styles.shadow, { backgroundColor: c.ink }]} />
            <View style={[styles.dialog, { backgroundColor: c.sf, borderColor: c.ink }]} accessibilityViewIsModal>
              <View style={styles.head}>
                <H1 style={{ fontSize: 30, flex: 1 }}>{editing ? 'Edit player' : 'Register a player'}</H1>
                <IconBtn onPress={onClose} label="Close"><CloseIcon color={c.ink} /></IconBtn>
              </View>

              <Field
                label="Full name"
                onBg
                value={f.name}
                onChangeText={set('name')}
                autoFocus
                autoCorrect={false}
                error={nameError ? 'Enter the player’s name.' : null}
                returnKeyType="next"
              />

              <View>
                <Txt style={styles.lbl}>Title</Txt>
                <View style={styles.titles} accessibilityRole="radiogroup" accessibilityLabel="Title">
                  {TITLES.map((t) => {
                    const on = f.title === t;
                    return (
                      <Pressable
                        key={t || 'none'}
                        onPress={() => set('title')(t)}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: on }}
                        style={[styles.tchip, { borderColor: on ? c.ink : c.line, backgroundColor: on ? c.ink : 'transparent' }]}
                      >
                        <Txt style={{ fontFamily: Fonts.semibold, fontSize: 15, color: on ? c.bg : c.ink }}>{t || 'None'}</Txt>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.grid2}>
                <Field label="Rating" onBg value={f.rating} onChangeText={set('rating')} keyboardType="number-pad" style={{ flex: 1 }} />
                <Field label="Batch or club" onBg value={f.batch} onChangeText={set('batch')} style={{ flex: 1 }} />
              </View>

              <View>
                <Txt style={styles.lbl}>Sex</Txt>
                <Seg full label="Sex" value={f.sex} onChange={set('sex')} options={[{ k: 'M', label: 'M' }, { k: 'F', label: 'F' }]} />
              </View>

              {editing ? (
                <Toggle on={f.active} onPress={() => set('active')(!f.active)} title={f.active ? 'Active, will be paired' : 'Sitting out, skipped when pairing'} />
              ) : null}

              <ErrorText>{error}</ErrorText>

              {removing && player ? (
                <Confirm>
                  <Txt style={{ lineHeight: 23 }}>
                    <Txt style={{ fontFamily: Fonts.bold }}>Remove {player.name}? </Txt>
                    Games they have played are deleted too, which changes their opponents’ points. To stop pairing them, switch them to sitting out instead.
                  </Txt>
                  <View style={styles.foot}>
                    <Btn kind="line" title={`Keep ${player.name}`} onPress={() => setRemoving(false)} disabled={busy} />
                    <Btn kind="red" title="Remove player" onPress={remove} disabled={busy} />
                  </View>
                </Confirm>
              ) : (
                <View style={styles.foot}>
                  {saved ? <Txt style={styles.saved} accessibilityLiveRegion="polite">{saved}</Txt> : null}
                  {editing && !saved ? <Btn kind="danger" title="Remove player" onPress={() => { setRemoving(true); setError(null); }} style={{ marginLeft: -12, marginRight: 'auto' }} /> : null}
                  <Btn kind="line" title={saved ? 'Close' : 'Cancel'} onPress={onClose} />
                  <Btn kind="red" title="Save player" onPress={save} disabled={busy} />
                </View>
              )}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingVertical: 24, paddingLeft: 16, paddingRight: 24 },
  shadow: { position: 'absolute', top: 10, left: 10, right: -10, bottom: -10 },
  dialog: { borderWidth: 2, paddingTop: 22, paddingHorizontal: 18, paddingBottom: 24, gap: 20 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lbl: { fontFamily: Fonts.semibold, fontSize: 15, marginBottom: 8 },
  titles: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tchip: { minWidth: 52, height: 44, paddingHorizontal: 10, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  grid2: { flexDirection: 'row', gap: 12 },
  foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 12 },
  saved: { fontFamily: Fonts.bold, width: '100%' },
});
