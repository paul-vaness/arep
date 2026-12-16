import { Feather } from '@expo/vector-icons';
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Mood } from '../ai/fuzzy/moneyHealth';
import { isWrappedSeason } from '../analytics/insights';
import { C, F, type IconName } from '../theme';
import { ArepMascot } from './ArepMascot';

export type QuickAction = 'expense' | 'income' | 'transfer' | 'sms' | 'ask' | 'wrapped' | 'loans';

interface Props {
  visible: boolean;
  mood: Mood;
  onClose: () => void;
  onSelect: (a: QuickAction) => void;
}

const RADIUS = 114;

/**
 * Crisp monochrome radial wheel anchored around the 3D Arep companion.
 * Only surfaces the Year node on Dec 31 or Jan 1; shows Loans on normal days.
 */
export const RadialMenu: React.FC<Props> = ({ visible, mood, onClose, onSelect }) => {
  const showYear = isWrappedSeason(new Date());
  const items: { id: QuickAction; icon: IconName; label: string; angle: number }[] = [
    { id: 'expense', icon: 'arrow-up-right', label: 'Expense', angle: -90 },
    { id: 'income', icon: 'arrow-down-left', label: 'Income', angle: -30 },
    { id: 'transfer', icon: 'repeat', label: 'Transfer', angle: 30 },
    showYear
      ? { id: 'wrapped', icon: 'bar-chart-2', label: 'Year', angle: 90 }
      : { id: 'loans', icon: 'users', label: 'Loans', angle: 90 },
    { id: 'ask', icon: 'message-circle', label: 'Ask', angle: 150 },
    { id: 'sms', icon: 'clipboard', label: 'Paste SMS', angle: 210 },
  ];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Text style={styles.title}>Quick actions</Text>
        <View style={styles.wheel}>
          <Pressable onPress={onClose} style={styles.center}>
            <ArepMascot mood={mood} size={76} animate={false} />
          </Pressable>
          {items.map((it) => {
            const rad = (it.angle * Math.PI) / 180;
            const x = Math.cos(rad) * RADIUS;
            const y = Math.sin(rad) * RADIUS;
            return (
              <Pressable
                key={it.id}
                onPress={() => {
                  onClose();
                  onSelect(it.id);
                }}
                style={[styles.node, { transform: [{ translateX: x }, { translateY: y }] }]}
              >
                <Feather name={it.icon} size={19} color={C.ink} />
                <Text style={styles.label}>{it.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.sub}>Tap outside to dismiss</Text>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(17,18,17,0.82)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: F.bold, fontSize: 17, color: '#FAFAF8', marginBottom: 20, letterSpacing: -0.2 },
  sub: { fontFamily: F.regular, fontSize: 12.5, color: '#A3A59E', marginTop: 24 },
  wheel: { width: 300, height: 300, alignItems: 'center', justifyContent: 'center' },
  center: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.border,
  },
  node: {
    position: 'absolute',
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.border,
    gap: 3,
  },
  label: { fontFamily: F.semi, fontSize: 11, color: C.ink },
});
