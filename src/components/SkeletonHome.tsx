import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { C } from '../theme';

/**
 * Clean pulsing skeleton loader shown briefly while preparing user data or finishing onboarding.
 */
export const SkeletonHome: React.FC = () => {
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.45, duration: 650, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <View style={styles.root}>
      <View style={styles.topBar}>
        <Animated.View style={[styles.bar, { width: 96, height: 28, borderRadius: 10, opacity: pulse }]} />
        <View style={styles.row}>
          <Animated.View style={[styles.circle, { width: 34, height: 34, opacity: pulse }]} />
          <Animated.View style={[styles.circle, { width: 36, height: 36, opacity: pulse }]} />
        </View>
      </View>

      <View style={styles.center}>
        <Animated.View style={[styles.bar, { width: 92, height: 14, opacity: pulse }]} />
        <Animated.View style={[styles.bar, { width: 210, height: 40, borderRadius: 14, marginTop: 10, opacity: pulse }]} />
        <Animated.View style={[styles.circle, { width: 170, height: 170, marginTop: 22, opacity: pulse }]} />
        <Animated.View style={[styles.bar, { width: 240, height: 42, borderRadius: 21, marginTop: 14, opacity: pulse }]} />
      </View>

      <View style={styles.quickRow}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={{ alignItems: 'center', gap: 8 }}>
            <Animated.View style={[styles.circle, { width: 56, height: 56, opacity: pulse }]} />
            <Animated.View style={[styles.bar, { width: 36, height: 11, opacity: pulse }]} />
          </View>
        ))}
      </View>

      <View style={styles.cardsRow}>
        <Animated.View style={[styles.card, { opacity: pulse }]} />
        <Animated.View style={[styles.card, { opacity: pulse }]} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, paddingHorizontal: 22, paddingTop: 16, paddingBottom: 100, justifyContent: 'space-between' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: { flexDirection: 'row', gap: 12 },
  center: { alignItems: 'center' },
  bar: { backgroundColor: C.recessed, borderRadius: 8 },
  circle: { backgroundColor: C.recessed, borderRadius: 999 },
  quickRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8 },
  cardsRow: { flexDirection: 'row', gap: 12 },
  card: { flex: 1, height: 98, borderRadius: 20, backgroundColor: C.recessed },
});
