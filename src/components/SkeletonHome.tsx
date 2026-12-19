import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { C, themedStyles } from '../theme';

/**
 * Clean Maya-emerald shimmer skeleton matching the wordmark-only header,
 * hero balance + Eggy companion stage, quick actions, and editorial observations list.
 */
export const SkeletonHome: React.FC = () => {
  const pulse = useRef(new Animated.Value(0.42)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.92, duration: 720, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.42, duration: 720, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <View style={styles.root}>
      {/* Wordmark-only top bar + single settings button */}
      <View style={styles.topBar}>
        <Animated.View style={[styles.bar, { width: 74, height: 24, borderRadius: 8, opacity: pulse }]} />
        <Animated.View style={[styles.circle, { width: 36, height: 36, opacity: pulse }]} />
      </View>

      {/* Balance + Eggy companion stage */}
      <View style={styles.hero}>
        <Animated.View style={[styles.bar, { width: 88, height: 12, opacity: pulse }]} />
        <Animated.View style={[styles.bar, { width: 196, height: 38, borderRadius: 12, marginTop: 10, opacity: pulse }]} />
        <Animated.View style={[styles.mascotCircle, { opacity: pulse }]} />
      </View>

      {/* 4 balanced quick actions */}
      <View style={styles.quickRow}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={styles.quickItem}>
            <Animated.View style={[styles.circle, { width: 52, height: 52, opacity: pulse }]} />
            <Animated.View style={[styles.bar, { width: 42, height: 11, opacity: pulse }]} />
          </View>
        ))}
      </View>

      {/* Editorial observations section (clean hairline list, zero cluttered pill boxes) */}
      <View style={styles.editorialSection}>
        <Animated.View style={[styles.bar, { width: 132, height: 14, opacity: pulse }]} />
        <View style={styles.editorialRow}>
          <Animated.View style={[styles.bar, { width: '72%', height: 16, opacity: pulse }]} />
          <Animated.View style={[styles.bar, { width: '54%', height: 12, marginTop: 8, opacity: pulse }]} />
        </View>
        <View style={[styles.editorialRow, styles.hairlineTop]}>
          <Animated.View style={[styles.bar, { width: '64%', height: 16, opacity: pulse }]} />
          <Animated.View style={[styles.bar, { width: '48%', height: 12, marginTop: 8, opacity: pulse }]} />
        </View>
      </View>
    </View>
  );
};

const styles = themedStyles({
  root: {
    flex: 1,
    backgroundColor: C.bg,
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 96,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  hero: {
    alignItems: 'center',
  },
  mascotCircle: {
    width: 168,
    height: 168,
    borderRadius: 84,
    backgroundColor: '#EEF6F2',
    marginTop: 22,
  },
  bar: {
    backgroundColor: '#EEF2F0',
    borderRadius: 8,
  },
  circle: {
    backgroundColor: '#EEF2F0',
    borderRadius: 999,
  },
  quickRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  quickItem: {
    alignItems: 'center',
    gap: 8,
  },
  editorialSection: {
    paddingTop: 8,
  },
  editorialRow: {
    paddingVertical: 14,
  },
  hairlineTop: {
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
});
