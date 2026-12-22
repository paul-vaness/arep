import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { usePipStore } from '../store/usePipStore';
import { C, F, themedStyles } from '../theme';
import type { FeedbackToast } from '../types';
import { playSound } from '../utils/sounds';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const CHECK_PATH_LEN = 26;
const AUTO_DISMISS_MS = 2100;

const KIND_COLOR: Record<NonNullable<FeedbackToast['kind']>, string> = {
  success: C.accent,
  info: C.obsidian,
  warning: C.warn,
};

/**
 * Studio-grade animated checkmark feedback banner.
 * Subscribes to `feedback` in `usePipStore`, springs in from top-center,
 * draws an animated SVG checkmark stroke with an expanding halo ring, and auto-dismisses.
 */
export function SuccessFeedback(): React.JSX.Element | null {
  const feedback = usePipStore((s) => s.feedback);
  const clearFeedback = usePipStore((s) => s.clearFeedback);

  const [displayed, setDisplayed] = useState<FeedbackToast | null>(null);
  const lastIdRef = useRef<number | null>(null);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dismissingRef = useRef(false);

  const translateY = useRef(new Animated.Value(-28)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const badgeScale = useRef(new Animated.Value(0.6)).current;
  const haloScale = useRef(new Animated.Value(0.85)).current;
  const haloOpacity = useRef(new Animated.Value(0)).current;
  const checkOffset = useRef(new Animated.Value(CHECK_PATH_LEN)).current;

  const dismiss = useCallback(() => {
    if (dismissingRef.current) return;
    dismissingRef.current = true;
    if (dismissTimerRef.current) {
      clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 0,
        duration: 180,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: -18,
        duration: 180,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start(() => {
      dismissingRef.current = false;
      setDisplayed(null);
      clearFeedback();
    });
  }, [clearFeedback, opacity, translateY]);

  useEffect(() => {
    if (!feedback) return;
    if (feedback.id === lastIdRef.current) return;
    lastIdRef.current = feedback.id;
    dismissingRef.current = false;

    if (dismissTimerRef.current) {
      clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }

    setDisplayed(feedback);

    // Safe native haptic notification + subtle web confirmation chime
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(
        feedback.kind === 'warning'
          ? Haptics.NotificationFeedbackType.Warning
          : Haptics.NotificationFeedbackType.Success,
      ).catch(() => {});
    } else if (feedback.kind !== 'warning') {
      playSound('save');
    }

    // Reset animated values cleanly
    translateY.setValue(-28);
    opacity.setValue(0);
    badgeScale.setValue(0.55);
    haloScale.setValue(0.85);
    haloOpacity.setValue(0.45);
    checkOffset.setValue(CHECK_PATH_LEN);

    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        damping: 20,
        stiffness: 280,
        mass: 0.85,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(badgeScale, {
        toValue: 1,
        damping: 13,
        stiffness: 300,
        mass: 0.8,
        useNativeDriver: true,
      }),
      Animated.timing(haloScale, {
        toValue: 1.72,
        duration: 520,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(haloOpacity, {
        toValue: 0,
        duration: 520,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(85),
        Animated.timing(checkOffset, {
          toValue: 0,
          duration: 310,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
      ]),
    ]).start();

    dismissTimerRef.current = setTimeout(() => {
      dismiss();
    }, AUTO_DISMISS_MS);

    return () => {
      if (dismissTimerRef.current) {
        clearTimeout(dismissTimerRef.current);
        dismissTimerRef.current = null;
      }
    };
  }, [badgeScale, checkOffset, dismiss, feedback, haloOpacity, haloScale, opacity, translateY]);

  if (!displayed) return null;

  const accent = KIND_COLOR[displayed.kind ?? 'success'];
  const topOffset = 10;

  return (
    <View pointerEvents="box-none" style={[styles.host, { top: topOffset }]}>
      <Animated.View
        style={[
          styles.wrap,
          {
            opacity,
            transform: [{ translateY }],
          },
        ]}
      >
        <Pressable onPress={dismiss} style={styles.pill} accessibilityRole="alert">
          <View style={styles.iconStage}>
            <Animated.View
              pointerEvents="none"
              style={[
                styles.halo,
                {
                  borderColor: accent,
                  opacity: haloOpacity,
                  transform: [{ scale: haloScale }],
                },
              ]}
            />
            <Animated.View style={[styles.badge, { backgroundColor: accent, transform: [{ scale: badgeScale }] }]}>
              <Svg width={18} height={18} viewBox="0 0 24 24">
                {Platform.OS === 'web' ? (
                  displayed.kind === 'warning' ? (
                    <Path
                      d="M12 7 V13 M12 17 H12.01"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth={2.6}
                      strokeLinecap="round"
                      strokeDasharray={CHECK_PATH_LEN}
                      strokeDashoffset={0}
                    />
                  ) : (
                    <Path
                      d="M6.4 12.6 L10.3 16.5 L17.8 8.4"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth={2.7}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray={CHECK_PATH_LEN}
                      strokeDashoffset={0}
                    />
                  )
                ) : displayed.kind === 'warning' ? (
                  <AnimatedPath
                    d="M12 7 V13 M12 17 H12.01"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth={2.6}
                    strokeLinecap="round"
                    strokeDasharray={CHECK_PATH_LEN}
                    strokeDashoffset={checkOffset}
                  />
                ) : (
                  <AnimatedPath
                    d="M6.4 12.6 L10.3 16.5 L17.8 8.4"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth={2.7}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={CHECK_PATH_LEN}
                    strokeDashoffset={checkOffset}
                  />
                )}
              </Svg>
            </Animated.View>
          </View>

          <View style={styles.copy}>
            <Text style={styles.title} numberOfLines={1}>
              {displayed.title}
            </Text>
            {displayed.subtitle ? (
              <Text style={styles.subtitle} numberOfLines={1}>
                {displayed.subtitle}
              </Text>
            ) : null}
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = themedStyles({
  host: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 9999,
  },
  wrap: {
    width: '100%',
    maxWidth: 356,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2ECE7',
    paddingVertical: 11,
    paddingHorizontal: 14,
    shadowColor: '#0E1111',
    shadowOpacity: 0.12,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  iconStage: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
  },
  badge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontFamily: F.bold,
    fontSize: 14.5,
    lineHeight: 19,
    color: C.ink,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontFamily: F.medium,
    fontSize: 12.5,
    lineHeight: 16,
    color: C.ink2,
    marginTop: 1,
  },
});
