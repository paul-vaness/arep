import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { C, F, themedStyles } from '../theme';

interface Props {
  onFinish: () => void;
}

const USE_NATIVE = Platform.OS !== 'web';
const LETTERS = ['e', 'g', 'g', 'y'] as const;

/**
 * Minimal wordmark-only animated launch splash for eggy.
 * Pure white stage, bold typographic stagger (e-g-g-y), elastic emerald dot drop,
 * brief confident hold, and smooth scale-up fade-out (~1.15s total).
 */
export const SplashOverlay: React.FC<Props> = ({ onFinish }) => {
  const rootOpacity = useRef(new Animated.Value(1)).current;
  const rootScale = useRef(new Animated.Value(1)).current;

  const letterAnims = useRef(
    LETTERS.map(() => ({
      opacity: new Animated.Value(0),
      translateY: new Animated.Value(16),
    })),
  ).current;

  const dotOpacity = useRef(new Animated.Value(0)).current;
  const dotTranslateY = useRef(new Animated.Value(-18)).current;
  const dotScale = useRef(new Animated.Value(0.2)).current;

  useEffect(() => {
    let cancelled = false;

    const letterEntrances = letterAnims.map((anim) =>
      Animated.parallel([
        Animated.timing(anim.opacity, {
          toValue: 1,
          duration: 210,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(anim.translateY, {
          toValue: 0,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE,
        }),
      ]),
    );

    const dotEntrance = Animated.parallel([
      Animated.timing(dotOpacity, {
        toValue: 1,
        duration: 90,
        easing: Easing.out(Easing.quad),
        useNativeDriver: USE_NATIVE,
      }),
      Animated.spring(dotTranslateY, {
        toValue: 0,
        friction: 5.2,
        tension: 190,
        useNativeDriver: USE_NATIVE,
      }),
      Animated.sequence([
        Animated.timing(dotScale, {
          toValue: 1.3,
          duration: 130,
          easing: Easing.out(Easing.back(1.8)),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.spring(dotScale, {
          toValue: 1,
          friction: 5,
          tension: 180,
          useNativeDriver: USE_NATIVE,
        }),
      ]),
    ]);

    const sequence = Animated.sequence([
      // Staggered e -> g -> g -> y entrance (55ms apart), overlapping elastic emerald dot right as 'y' lands
      Animated.parallel([
        Animated.stagger(55, letterEntrances),
        Animated.sequence([Animated.delay(245), dotEntrance]),
      ]),
      // Brief confident hold
      Animated.delay(300),
      // Smooth exit fade + subtle scale lift (280ms)
      Animated.parallel([
        Animated.timing(rootOpacity, {
          toValue: 0,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(rootScale, {
          toValue: 1.03,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE,
        }),
      ]),
    ]);

    sequence.start(({ finished }) => {
      if (!cancelled && finished) {
        onFinish();
      }
    });

    return () => {
      cancelled = true;
      sequence.stop();
    };
  }, [dotOpacity, dotScale, dotTranslateY, letterAnims, onFinish, rootOpacity, rootScale]);

  return (
    <Animated.View
      style={[
        styles.root,
        {
          opacity: rootOpacity,
          transform: [{ scale: rootScale }],
        },
      ]}
    >
      <View style={styles.wordmarkRow} accessibilityRole="header" accessibilityLabel="eggy.">
        {LETTERS.map((char, idx) => (
          <Animated.Text
            key={`${char}-${idx}`}
            selectable={false}
            allowFontScaling={false}
            numberOfLines={1}
            style={[
              styles.letter,
              idx < LETTERS.length - 1 ? styles.letterTight : null,
              {
                opacity: letterAnims[idx].opacity,
                transform: [{ translateY: letterAnims[idx].translateY }],
              },
            ]}
          >
            {char}
          </Animated.Text>
        ))}

        <Animated.View
          style={[
            styles.emeraldDot,
            {
              opacity: dotOpacity,
              transform: [{ translateY: dotTranslateY }, { scale: dotScale }],
            },
          ]}
        />
      </View>
    </Animated.View>
  );
};

const styles = themedStyles({
  root: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  letter: {
    fontFamily: F.bold,
    fontSize: 46,
    lineHeight: 54,
    letterSpacing: -1.6,
    color: C.ink,
    includeFontPadding: false,
  },
  letterTight: {
    marginRight: -1.6,
  },
  emeraldDot: {
    width: 10.5,
    height: 10.5,
    borderRadius: 99,
    backgroundColor: C.accent,
    marginLeft: 2.5,
    marginBottom: 11.5,
  },
});
