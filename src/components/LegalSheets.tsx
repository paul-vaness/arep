import React, { useState } from 'react';
import { usePipStore } from '../store/usePipStore';
import { ownerProfile, verifyOwner } from '../utils/owner';
import app from '../../app.json';
import { Text, View, Pressable, TextInput, Linking } from 'react-native';
import { C, F, themedStyles } from '../theme';
import { ArepLogo } from './BrandMark';
import { Sheet } from './Sheet';

/**
 * About & Credits sheet honoring the CSELEC1 team and Prof. Alain Anuevo.
 */
export const CreditsSheet: React.FC<{ visible: boolean; onClose: () => void; onUnlock: () => void }> = ({
  visible,
  onClose,
  onUnlock,
}) => {
  const profile = usePipStore((s) => s.profile);
  const [prompt, setPrompt] = useState(false);
  const [key, setKey] = useState('');
  const [error, setError] = useState('');
  const eligible = ownerProfile(profile);
  function close() {
    setPrompt(false);
    setKey('');
    setError('');
    onClose();
  }
  async function unlock() {
    const valid = await verifyOwner(key).catch(() => false);
    setKey('');
    if (valid && eligible) {
      close();
      onUnlock();
    } else setError('Could not unlock. Check the key and try again.');
  }
  return (
    <Sheet visible={visible} onClose={close} title="About Eggy" full>
      <View style={styles.brandHeader}>
        <ArepLogo size={36} />
        <Text style={styles.intro}>
          A pocket money tracker for everyday life in the Philippines. Log in English or Taglish. Your ledger
          stays on this device until you choose to share it.
        </Text>
      </View>
      <View style={styles.creditRow}>
        <Text style={styles.role}>Lead Developer</Text>
        <Text style={styles.member}>Paul Vaness Ramos</Text>
      </View>

      <View style={styles.creditRow}>
        <Text style={styles.role}>Documentation</Text>
        <Text style={styles.member}>Ishee Margareth Esteleydes</Text>
      </View>

      <View style={styles.creditRow}>
        <Text style={styles.role}>Testers</Text>
        <Text style={styles.member}>John Errol Siervo</Text>
        <Text style={styles.member}>Angelo Ballan</Text>
        <Text style={styles.member}>Mark Anthony Gomez</Text>
      </View>

      <View style={styles.creditRow}>
        <Text style={styles.role}>Quality Assurance</Text>
        <Text style={styles.member}>Ayessa Digno</Text>
        <Text style={styles.member}>Rica Mae Bautista</Text>
      </View>

      <View style={styles.creditRow}>
        <Text style={styles.role}>Course</Text>
        <Text style={styles.member}>CSELEC1 · Prof. Alain Anuevo</Text>
      </View>
      <View style={styles.creditRow}>
        <Text style={styles.role}>Sound & music</Text>
        <Text
          style={styles.member}
          onPress={() => Linking.openURL('https://opengameart.org/content/interface-sounds')}
        >
          Interface Sounds · Kenney · CC0 ↗
        </Text>
        <Text
          style={styles.member}
          accessibilityRole="link"
          onPress={() =>
            Linking.openURL('https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100223')
          }
        >
          Friendly Day · Kevin MacLeod
        </Text>
        <Text
          style={styles.intro}
          onPress={() => Linking.openURL('https://creativecommons.org/licenses/by/4.0/')}
        >
          incompetech.com · CC BY 4.0 ↗
        </Text>
      </View>
      <Pressable disabled={!eligible} delayLongPress={1200} onLongPress={() => setPrompt(true)}>
        <Text style={styles.ver}>Eggy · Version {app.expo.version}</Text>
      </Pressable>
      {eligible && prompt && (
        <View style={styles.creditRow}>
          <TextInput
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="Private key"
            placeholderTextColor={C.ink3}
            style={[styles.member, { paddingVertical: 12 }]}
            value={key}
            onChangeText={setKey}
            onSubmitEditing={unlock}
          />
          {error && <Text style={styles.intro}>{error}</Text>}
          <Pressable accessibilityRole="button" onPress={unlock}>
            <Text style={styles.member}>Unlock yearbook</Text>
          </Pressable>
        </View>
      )}
    </Sheet>
  );
};

export const TermsSheet: React.FC<{ visible: boolean; onClose: () => void }> = ({ visible, onClose }) => (
  <Sheet visible={visible} onClose={onClose} title="Terms & Privacy" subtitle="Effective December 2026" full>
    <View style={styles.clauseFirst}>
      <Text style={styles.clauseTitle}>1. Local-First Privacy</Text>
      <Text style={styles.clauseBody}>
        All financial records, balances, custom categories, profile details, and achievements are stored
        strictly on your device using local storage. Eggy does not transmit your personal financial data to
        external servers and never requests bank or e-wallet login credentials.
      </Text>
    </View>

    <View style={styles.clause}>
      <Text style={styles.clauseTitle}>2. Informational Purpose</Text>
      <Text style={styles.clauseBody}>
        Eggy provides automated categorization, affordability estimates, spending forecasts, and habit
        observations to help you organize personal expenses. Outputs are informational only and do not
        constitute licensed financial, legal, or tax advice.
      </Text>
    </View>

    <View style={styles.clause}>
      <Text style={styles.clauseTitle}>3. SMS & Manual Entries</Text>
      <Text style={styles.clauseBody}>
        When you paste a transaction notification from GCash, Maya, BPI, BDO, or UnionBank, Eggy parses the text
        locally on your phone to extract amounts, merchants, and reference numbers. Always verify amounts before
        confirming an entry.
      </Text>
    </View>

    <View style={styles.clause}>
      <Text style={styles.clauseTitle}>4. Academic Project & Open Use</Text>
      <Text style={styles.clauseBody}>
        Eggy was created as a final project for CSELEC1 under Prof. Alain Anuevo. You may reset or clear all
        stored data at any time from Settings.
      </Text>
    </View>
  </Sheet>
);

const styles = themedStyles({
  brandHeader: {
    paddingTop: 4,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 12,
  },
  intro: { fontFamily: F.regular, fontSize: 14.5, lineHeight: 22, color: C.ink2 },
  creditRow: {
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 4,
  },
  role: {
    fontFamily: F.bold,
    fontSize: 12,
    color: C.accentDeep,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  member: { fontFamily: F.semi, fontSize: 15.5, lineHeight: 22, color: C.ink },
  ver: { fontFamily: F.medium, fontSize: 13, color: C.ink2, textAlign: 'center', marginTop: 20 },
  clauseFirst: { paddingTop: 4, paddingBottom: 18, gap: 8 },
  clause: {
    paddingVertical: 18,
    borderTopWidth: 1,
    borderTopColor: C.border,
    gap: 8,
  },
  clauseTitle: { fontFamily: F.bold, fontSize: 15.5, color: C.ink, letterSpacing: -0.1 },
  clauseBody: { fontFamily: F.regular, fontSize: 14.5, lineHeight: 22, color: C.ink2 },
});
