import React, { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePipStore } from '../store/usePipStore';
import { C, F, themedStyles } from '../theme';
import { peso } from '../utils/format';
import { ArepIcon } from './ArepIcons';

export const UndoDeleteBar: React.FC = () => {
  const insets = useSafeAreaInsets();
  const lastDeleted = usePipStore((s) => s.lastDeleted);
  const undoDeleteTransaction = usePipStore((s) => s.undoDeleteTransaction);
  const clearLastDeleted = usePipStore((s) => s.clearLastDeleted);

  useEffect(() => {
    if (!lastDeleted) return;
    const timer = setTimeout(() => clearLastDeleted(), 9000);
    return () => clearTimeout(timer);
  }, [lastDeleted, clearLastDeleted]);

  if (!lastDeleted) return null;
  const { tx } = lastDeleted;

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) + 78 }]}>
      <View style={styles.bar}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.title} numberOfLines={1}>
            Entry deleted
          </Text>
          <Text style={styles.sub} numberOfLines={1}>
            {tx.merchant || tx.category} · {peso(tx.amount)}
          </Text>
        </View>
        <Pressable
          onPress={undoDeleteTransaction}
          style={({ pressed }) => [styles.undoBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Undo delete"
        >
          <ArepIcon name="repeat" size={13} color={C.obsidian} />
          <Text style={styles.undoTxt}>Undo</Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = themedStyles({
  wrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 40,
  },
  bar: {
    width: '100%',
    maxWidth: 420,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.obsidian,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
    ...(Platform.OS === 'web'
      ? ({ boxShadow: '0 10px 28px rgba(14,17,17,0.24)' } as any)
      : { elevation: 10, shadowColor: '#0E1111', shadowOpacity: 0.24, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } }),
  },
  title: { fontFamily: F.semi, fontSize: 13.5, color: '#FFFFFF' },
  sub: { fontFamily: F.regular, fontSize: 12, color: '#B8C4BF', marginTop: 1 },
  undoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  undoTxt: { fontFamily: F.bold, fontSize: 12.5, color: C.obsidian },
  pressed: { opacity: 0.7 },
});
