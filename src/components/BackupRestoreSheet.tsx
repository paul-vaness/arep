import * as Haptics from 'expo-haptics';
import * as Clipboard from 'expo-clipboard';
import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { usePipStore } from '../store/usePipStore';
import { C, F, TABULAR, themedStyles } from '../theme';
import type { EggyBackupData } from '../types';
import { backupFilename, exportBackup, parseBackup, pickBackupText, serializeBackup } from '../utils/backup';
import { peso } from '../utils/format';
import { ArepIcon } from './ArepIcons';
import { Sheet } from './Sheet';

interface Props {
  visible: boolean;
  onClose: () => void;
}

const webNoOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null;

export const BackupRestoreSheet: React.FC<Props> = ({ visible, onClose }) => {
  const buildBackup = usePipStore((s) => s.buildBackup);
  const importBackup = usePipStore((s) => s.importBackup);
  const triggerFeedback = usePipStore((s) => s.triggerFeedback);

  const [message, setMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [pasteText, setPasteText] = useState('');
  const [showPaste, setShowPaste] = useState(false);
  const [pending, setPending] = useState<EggyBackupData | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) {
      setMessage(null);
      setPasteText('');
      setShowPaste(false);
      setPending(null);
      setBusy(false);
    }
  }, [visible]);

  const exportedSummary = () => {
    const d = buildBackup();
    const walletTotal = d.wallets.reduce((a, w) => a + w.balance, 0);
    return `${d.wallets.length} accounts · ${d.transactions.length} entries · ${peso(walletTotal)}`;
  };

  const handleExport = async () => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const data = buildBackup();
      const raw = serializeBackup(data);
      const result = await exportBackup(raw, backupFilename());
      if (result === 'cancelled') {
        setMessage({ kind: 'ok', text: 'Export cancelled.' });
        return;
      }
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      setMessage({ kind: 'ok', text: `Backup exported: ${data.wallets.length} accounts, ${data.transactions.length} entries.` });
      triggerFeedback({ title: 'Backup exported', subtitle: 'Your JSON file is ready', kind: 'success' });
    } catch (e: any) {
      setMessage({ kind: 'err', text: e?.message || 'Could not export backup.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    try {
      await Clipboard.setStringAsync(serializeBackup(buildBackup()));
      setMessage({ kind: 'ok', text: 'Backup JSON copied to clipboard.' });
    } catch {
      setMessage({ kind: 'err', text: 'Clipboard unavailable — use Export backup file instead.' });
    }
  };

  const handlePick = async () => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const text = await pickBackupText();
      if (!text) {
        setBusy(false);
        return;
      }
      const parsed = parseBackup(text);
      setPending(parsed);
      setMessage({ kind: 'ok', text: 'Backup file read. Review and confirm restore below.' });
    } catch (e: any) {
      setPending(null);
      setMessage({ kind: 'err', text: e?.message || 'Could not read that backup file.' });
    } finally {
      setBusy(false);
    }
  };

  const handleParsePaste = () => {
    if (!pasteText.trim()) {
      setMessage({ kind: 'err', text: 'Paste backup JSON first.' });
      return;
    }
    try {
      const parsed = parseBackup(pasteText);
      setPending(parsed);
      setMessage({ kind: 'ok', text: 'Backup JSON parsed. Review and confirm restore below.' });
    } catch (e: any) {
      setPending(null);
      setMessage({ kind: 'err', text: e?.message || 'Invalid backup JSON.' });
    }
  };

  const handleRestore = () => {
    if (!pending) return;
    importBackup(pending);
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    setPending(null);
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Backup & restore"
      subtitle="Your data stays local — export a private JSON snapshot anytime"
      full
    >
      <Text style={styles.kicker}>CURRENT DATA</Text>
      <View style={styles.summaryCard}>
        <ArepIcon name="shield" size={20} color={C.accentDeep} />
        <View style={{ flex: 1 }}>
          <Text style={styles.summaryTitle}>Local snapshot</Text>
          <Text style={[styles.summarySub, TABULAR]}>{exportedSummary()}</Text>
        </View>
      </View>

      <Text style={styles.kicker}>EXPORT</Text>
      <Pressable
        onPress={handleExport}
        style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed, busy && { opacity: 0.6 }]}
        accessibilityRole="button"
        accessibilityLabel="Export backup file"
      >
        <ArepIcon name="share" size={15} color="#FFFFFF" />
        <Text style={styles.primaryTxt}>{busy ? 'Preparing…' : 'Export backup file'}</Text>
      </Pressable>
      <Pressable
        onPress={handleCopy}
        style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
        accessibilityRole="button"
      >
        <Text style={styles.secondaryTxt}>Copy JSON to clipboard</Text>
      </Pressable>

      <Text style={styles.kicker}>RESTORE</Text>
      <Text style={styles.help}>
        Importing replaces the data on this device. App lock and notification preferences stay
        local and are not included in backups.
      </Text>
      <View style={styles.restoreRow}>
        <Pressable
          onPress={handlePick}
          style={({ pressed }) => [styles.restoreBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Choose backup file"
        >
          <ArepIcon name="doc" size={15} color={C.ink} />
          <Text style={styles.restoreBtnTxt}>Choose file</Text>
        </Pressable>
        <Pressable
          onPress={() => setShowPaste((v) => !v)}
          style={({ pressed }) => [styles.restoreBtn, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <Text style={styles.restoreBtnTxt}>{showPaste ? 'Hide paste box' : 'Paste JSON'}</Text>
        </Pressable>
      </View>

      {showPaste && (
        <View style={styles.pasteBox}>
          <TextInput
            value={pasteText}
            onChangeText={setPasteText}
            placeholder='Paste your eggy-backup JSON here…'
            placeholderTextColor={C.ink3}
            multiline
            style={[styles.pasteInput, webNoOutline]}
            accessibilityLabel="Backup JSON"
          />
          <Pressable
            onPress={handleParsePaste}
            style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Text style={styles.secondaryTxt}>Validate pasted JSON</Text>
          </Pressable>
        </View>
      )}

      {message && (
        <View style={[styles.msgBox, message.kind === 'err' ? styles.msgErr : styles.msgOk]}>
          <Text style={[styles.msgTxt, { color: message.kind === 'err' ? C.danger : C.accentDeep }]}>
            {message.text}
          </Text>
        </View>
      )}

      {pending && (
        <View style={styles.pendingCard}>
          <Text style={styles.pendingTitle}>Ready to restore</Text>
          <Text style={[styles.pendingSub, TABULAR]}>
            {pending.wallets.length} accounts · {pending.transactions.length} entries ·{' '}
            {pending.goals.length} goals · {pending.recurringRules.length} recurring rules
          </Text>
          <Text style={styles.pendingProfile}>
            Profile: {pending.profile?.name?.trim() || 'Unnamed'}
            {pending.profile?.handle ? ` (@${pending.profile.handle})` : ''}
          </Text>
          <Text style={styles.pendingReplace}>
            Replaces your current {buildBackup().wallets.length} accounts and{' '}
            {buildBackup().transactions.length} entries.
          </Text>
          <View style={styles.confirmRow}>
            <Pressable
              onPress={() => setPending(null)}
              style={({ pressed }) => [styles.cancelBtn, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <Text style={styles.cancelTxt}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={handleRestore}
              style={({ pressed }) => [styles.confirmBtn, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <Text style={styles.confirmTxt}>Replace my data</Text>
            </Pressable>
          </View>
        </View>
      )}
    </Sheet>
  );
};

const styles = themedStyles({
  kicker: { fontFamily: F.semi, fontSize: 10.5, color: C.ink3, letterSpacing: 0.9, marginTop: 18, marginBottom: 8 },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    padding: 15,
  },
  summaryTitle: { fontFamily: F.semi, fontSize: 14, color: C.ink },
  summarySub: { fontFamily: F.regular, fontSize: 12.5, color: C.ink2, marginTop: 2 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: C.obsidian,
    borderRadius: 14,
    paddingVertical: 14,
  },
  primaryTxt: { fontFamily: F.bold, fontSize: 14, color: '#FFFFFF' },
  secondaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    borderRadius: 12,
    paddingVertical: 11,
    marginTop: 8,
    paddingHorizontal: 14,
  },
  secondaryTxt: { fontFamily: F.semi, fontSize: 13, color: C.ink },
  help: { fontFamily: F.regular, fontSize: 12.5, lineHeight: 18, color: C.ink2, marginBottom: 10 },
  restoreRow: { flexDirection: 'row', gap: 8 },
  restoreBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  restoreBtnTxt: { fontFamily: F.semi, fontSize: 12.5, color: C.ink },
  pasteBox: { marginTop: 10 },
  pasteInput: {
    minHeight: 110,
    maxHeight: 180,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    backgroundColor: C.mist,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: F.regular,
    fontSize: 12,
    color: C.ink,
    textAlignVertical: 'top',
  },
  msgBox: { marginTop: 12, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  msgOk: { backgroundColor: C.accentTint },
  msgErr: { backgroundColor: C.dangerTint },
  msgTxt: { fontFamily: F.semi, fontSize: 12.5, lineHeight: 17 },
  pendingCard: {
    marginTop: 14,
    borderWidth: 1,
    borderColor: C.accent,
    backgroundColor: C.accentTint,
    borderRadius: 16,
    padding: 14,
  },
  pendingTitle: { fontFamily: F.bold, fontSize: 14.5, color: C.ink },
  pendingSub: { fontFamily: F.medium, fontSize: 12.5, color: C.ink2, marginTop: 3 },
  pendingProfile: { fontFamily: F.regular, fontSize: 12.5, color: C.ink2, marginTop: 2 },
  pendingReplace: { fontFamily: F.medium, fontSize: 12, color: C.ink3, marginTop: 5 },
  confirmRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    alignItems: 'center',
  },
  cancelTxt: { fontFamily: F.semi, fontSize: 13, color: C.ink },
  confirmBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: C.accentDeep,
    alignItems: 'center',
  },
  confirmTxt: { fontFamily: F.bold, fontSize: 13, color: '#FFFFFF' },
  pressed: { opacity: 0.65 },
});
