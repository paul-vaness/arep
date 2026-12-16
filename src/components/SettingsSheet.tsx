import { Feather } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { usePipStore } from '../store/usePipStore';
import { C, F } from '../theme';
import type { Personality } from '../types';
import { Sheet } from './Sheet';

interface Props {
  visible: boolean;
  onClose: () => void;
  onOpenAiInspector: () => void;
  onPreviewWrapped: () => void;
  onOpenCredits: () => void;
  onOpenTerms: () => void;
  onToast: (m: string) => void;
}

const TONES: { id: Personality; label: string }[] = [
  { id: 'chill', label: 'Calm' },
  { id: 'nanay', label: 'Direct' },
  { id: 'roast', label: 'Candid' },
];

export const SettingsSheet: React.FC<Props> = ({
  visible,
  onClose,
  onOpenAiInspector,
  onPreviewWrapped,
  onOpenCredits,
  onOpenTerms,
  onToast,
}) => {
  const { personality, setPersonality, inspectMode, setInspectMode, resetDemo, startFresh, resetOnboarding } = usePipStore();

  return (
    <Sheet visible={visible} onClose={onClose} title="Settings" subtitle="Preferences, intelligence & privacy" full>
      <Text style={styles.kicker}>Companion Tone</Text>
      <View style={styles.toneRow}>
        {TONES.map((t) => {
          const on = personality === t.id;
          return (
            <Pressable
              key={t.id}
              onPress={() => {
                setPersonality(t.id);
                onToast(`Tone set to ${t.label}`);
              }}
              style={[styles.toneBtn, on && styles.toneOn]}
            >
              <Text style={[styles.toneTxt, on && { color: '#FFFFFF' }]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.kicker, { marginTop: 18 }]}>Intelligence</Text>
      <View style={styles.group}>
        <Pressable
          onPress={() => {
            onClose();
            onOpenAiInspector();
          }}
          style={styles.row}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Habits & Health Breakdown</Text>
            <Text style={styles.rowSub}>Patterns, pace, and how Arep reasons</Text>
          </View>
          <Feather name="chevron-right" size={17} color={C.ink3} />
        </Pressable>

        <Pressable
          onPress={() => {
            setInspectMode(!inspectMode);
            onToast(!inspectMode ? 'Word reasoning enabled in Ask Arep' : 'Word reasoning hidden');
          }}
          style={[styles.row, styles.rowDiv]}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Show reasoning in Ask Arep</Text>
            <Text style={styles.rowSub}>See which words drove each prediction</Text>
          </View>
          <View style={[styles.toggle, inspectMode && styles.toggleOn]}>
            <View style={[styles.knob, inspectMode && styles.knobOn]} />
          </View>
        </Pressable>

        <Pressable
          onPress={() => {
            onClose();
            onPreviewWrapped();
          }}
          style={[styles.row, styles.rowDiv]}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>{new Date().getFullYear()} Year in Review</Text>
            <Text style={styles.rowSub}>Auto-appears on Dec 31 – Jan 1</Text>
          </View>
          <Feather name="chevron-right" size={17} color={C.ink3} />
        </Pressable>
      </View>

      <Text style={[styles.kicker, { marginTop: 18 }]}>About</Text>
      <View style={styles.group}>
        <Pressable
          onPress={() => {
            onClose();
            onOpenCredits();
          }}
          style={styles.row}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>About Arep & Credits</Text>
            <Text style={styles.rowSub}>Team, course info & acknowledgements</Text>
          </View>
          <Feather name="chevron-right" size={17} color={C.ink3} />
        </Pressable>
        <Pressable
          onPress={() => {
            onClose();
            onOpenTerms();
          }}
          style={[styles.row, styles.rowDiv]}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Terms of Service & Privacy</Text>
            <Text style={styles.rowSub}>Local-first storage and usage terms</Text>
          </View>
          <Feather name="chevron-right" size={17} color={C.ink3} />
        </Pressable>
      </View>

      <Text style={[styles.kicker, { marginTop: 18 }]}>Data</Text>
      <View style={styles.btnRow}>
        <Pressable
          onPress={() => {
            resetDemo();
            onToast('Loaded sample history');
            onClose();
          }}
          style={styles.dataBtn}
        >
          <Text style={styles.dataTxt}>Sample History</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            onClose();
            resetOnboarding();
          }}
          style={styles.dataBtn}
        >
          <Text style={styles.dataTxt}>Run Setup</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            startFresh();
            onToast('Cleared to fresh accounts');
            onClose();
          }}
          style={styles.dataBtn}
        >
          <Text style={[styles.dataTxt, { color: C.danger }]}>Clear</Text>
        </Pressable>
      </View>
    </Sheet>
  );
};

const styles = StyleSheet.create({
  kicker: { fontFamily: F.semi, fontSize: 12.5, color: C.ink2, marginBottom: 8 },
  toneRow: { flexDirection: 'row', gap: 8 },
  toneBtn: { flex: 1, height: 42, backgroundColor: C.mist, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  toneOn: { backgroundColor: C.obsidian },
  toneTxt: { fontFamily: F.semi, fontSize: 13.5, lineHeight: 17, color: C.ink },
  group: { backgroundColor: C.mist, borderRadius: 18, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 10 },
  rowDiv: { borderTopWidth: 1, borderTopColor: C.border },
  rowTitle: { fontFamily: F.semi, fontSize: 14.5, lineHeight: 19, color: C.ink },
  rowSub: { fontFamily: F.regular, fontSize: 12, lineHeight: 16, color: C.ink2, marginTop: 2 },
  toggle: { width: 44, height: 26, borderRadius: 13, backgroundColor: '#D4DBE6', padding: 3, justifyContent: 'center' },
  toggleOn: { backgroundColor: C.accent },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF' },
  knobOn: { alignSelf: 'flex-end' },
  btnRow: { flexDirection: 'row', gap: 8 },
  dataBtn: { flex: 1, height: 44, backgroundColor: C.mist, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  dataTxt: { fontFamily: F.semi, fontSize: 12.5, lineHeight: 16, color: C.ink },
});
