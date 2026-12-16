import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { usePipStore } from '../store/usePipStore';
import { C, F } from '../theme';
import type { Personality } from '../types';
import { ArepIcon } from './ArepIcons';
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

const TONES: { id: Personality; label: string; desc: string }[] = [
  { id: 'chill', label: 'Calm', desc: 'Quiet' },
  { id: 'nanay', label: 'Direct', desc: 'Firm' },
  { id: 'roast', label: 'Candid', desc: 'Honest' },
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
      <Text style={styles.kicker}>COMPANION TONE</Text>
      <View style={styles.toneTabs}>
        {TONES.map((t) => {
          const on = personality === t.id;
          return (
            <Pressable
              key={t.id}
              onPress={() => {
                setPersonality(t.id);
                onToast(`Tone set to ${t.label}`);
              }}
              style={[styles.toneTab, on && styles.toneTabOn]}
            >
              <Text style={[styles.toneTxt, on && styles.toneTxtOn]}>{t.label}</Text>
              <Text style={[styles.toneSub, on && styles.toneSubOn]}>{t.desc}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.kicker, { marginTop: 22 }]}>INTELLIGENCE</Text>
      <View style={styles.list}>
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
          <ArepIcon name="chevronRight" size={16} color={C.ink3} />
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
          <ArepIcon name="chevronRight" size={16} color={C.ink3} />
        </Pressable>
      </View>

      <Text style={[styles.kicker, { marginTop: 22 }]}>ABOUT</Text>
      <View style={styles.list}>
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
          <ArepIcon name="chevronRight" size={16} color={C.ink3} />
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
          <ArepIcon name="chevronRight" size={16} color={C.ink3} />
        </Pressable>
      </View>

      <Text style={[styles.kicker, { marginTop: 22 }]}>DATA</Text>
      <View style={styles.dataStrip}>
        <Pressable
          onPress={() => {
            resetDemo();
            onToast('Loaded sample history');
            onClose();
          }}
          style={styles.dataCell}
        >
          <Text style={styles.dataTxt}>Sample History</Text>
        </Pressable>
        <View style={styles.vDivider} />
        <Pressable
          onPress={() => {
            onClose();
            resetOnboarding();
          }}
          style={styles.dataCell}
        >
          <Text style={styles.dataTxt}>Run Setup</Text>
        </Pressable>
        <View style={styles.vDivider} />
        <Pressable
          onPress={() => {
            startFresh();
            onToast('Cleared to fresh accounts');
            onClose();
          }}
          style={styles.dataCell}
        >
          <Text style={[styles.dataTxt, { color: C.danger }]}>Clear</Text>
        </Pressable>
      </View>
    </Sheet>
  );
};

const styles = StyleSheet.create({
  kicker: { fontFamily: F.semi, fontSize: 10.5, color: C.ink3, letterSpacing: 0.9, marginBottom: 6 },
  toneTabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  toneTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  toneTabOn: { borderBottomColor: C.accent },
  toneTxt: { fontFamily: F.semi, fontSize: 14.5, lineHeight: 19, color: C.ink2 },
  toneTxtOn: { color: C.ink },
  toneSub: { fontFamily: F.regular, fontSize: 11.5, lineHeight: 15, color: C.ink3, marginTop: 1 },
  toneSubOn: { color: C.accentDeep, fontFamily: F.medium },
  list: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.border },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12 },
  rowDiv: { borderTopWidth: 1, borderTopColor: C.border },
  rowTitle: { fontFamily: F.semi, fontSize: 14.5, lineHeight: 19, color: C.ink },
  rowSub: { fontFamily: F.regular, fontSize: 12, lineHeight: 16, color: C.ink2, marginTop: 2 },
  toggle: { width: 44, height: 26, borderRadius: 13, backgroundColor: C.recessed, padding: 3, justifyContent: 'center' },
  toggleOn: { backgroundColor: C.accent },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF' },
  knobOn: { alignSelf: 'flex-end' },
  dataStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.border,
  },
  dataCell: { flex: 1, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
  vDivider: { width: 1, alignSelf: 'stretch', backgroundColor: C.border },
  dataTxt: { fontFamily: F.semi, fontSize: 13, lineHeight: 17, color: C.ink },
});
