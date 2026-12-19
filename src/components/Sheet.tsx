import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, themedStyles } from '../theme';
import { ArepIcon } from './ArepIcons';

interface SheetProps {
  visible: boolean;
  title?: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  full?: boolean;
  rightAction?: React.ReactNode;
}

const USE_NATIVE = Platform.OS !== 'web';

/**
 * Spring-physics bottom sheet with smooth backdrop fade, drag-to-dismiss,
 * crisp 26px top corners, and keyboard-safe content.
 */
export const Sheet: React.FC<SheetProps> = ({
  visible,
  title,
  subtitle,
  onClose,
  children,
  footer,
  full,
  rightAction,
}) => {
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);

  const backdropOp = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const translateY = useRef(new Animated.Value(visible ? 0 : height)).current;

  const heightRef = useRef(height);
  heightRef.current = height;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const drag = useRef({ startY: 0 }).current;

  // Mount on open, animate out on close (runs only when visibility changes).
  useEffect(() => {
    if (visible) {
      setMounted(true);
      return;
    }
    if (!mounted) return;

    Animated.parallel([
      Animated.timing(backdropOp, {
        toValue: 0,
        duration: 170,
        easing: Easing.in(Easing.quad),
        useNativeDriver: USE_NATIVE,
      }),
      Animated.timing(translateY, {
        toValue: heightRef.current,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: USE_NATIVE,
      }),
    ]).start(({ finished }) => {
      if (finished) setMounted(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // Animate in only once the panel is actually mounted.
  useEffect(() => {
    if (!visible || !mounted) return;

    backdropOp.setValue(0);
    translateY.setValue(heightRef.current);
    Animated.parallel([
      Animated.timing(backdropOp, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        damping: 26,
        stiffness: 300,
        mass: 0.9,
        useNativeDriver: USE_NATIVE,
      }),
    ]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, visible]);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderGrant: () => {
        translateY.stopAnimation((value) => {
          drag.startY = value;
        });
      },
      onPanResponderMove: (_, g) => {
        const next = Math.max(0, drag.startY + g.dy);
        translateY.setValue(next);
        backdropOp.setValue(Math.max(0.25, 1 - next / (heightRef.current * 0.55)));
      },
      onPanResponderRelease: (_, g) => {
        if ((drag.startY + g.dy > 96) || g.vy > 0.55) {
          onCloseRef.current();
          return;
        }
        Animated.parallel([
          Animated.spring(translateY, {
            toValue: 0,
            damping: 24,
            stiffness: 280,
            mass: 0.85,
            useNativeDriver: USE_NATIVE,
          }),
          Animated.timing(backdropOp, {
            toValue: 1,
            duration: 160,
            useNativeDriver: USE_NATIVE,
          }),
        ]).start();
      },
      onPanResponderTerminate: () => {
        Animated.parallel([
          Animated.spring(translateY, { toValue: 0, damping: 24, stiffness: 280, useNativeDriver: USE_NATIVE }),
          Animated.timing(backdropOp, { toValue: 1, duration: 160, useNativeDriver: USE_NATIVE }),
        ]).start();
      },
    }),
  ).current;

  if (!mounted) return null;

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined}
        style={[styles.root, { maxWidth: width }]}
      >
        <Animated.View style={[styles.backdrop, { opacity: backdropOp }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close sheet" />
        </Animated.View>

        <Animated.View
          style={[
            styles.panel,
            full ? { maxHeight: '92%', minHeight: '72%' } : { maxHeight: '85%' },
            {
              paddingBottom: Math.max(insets.bottom, 20),
              transform: [{ translateY }],
            },
          ]}
        >
          <Pressable
            onPress={onClose}
            style={styles.handleWrap}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Close sheet"
            {...panResponder.panHandlers}
          >
            <View style={styles.handle} />
          </Pressable>

          {(title || rightAction) && (
            <View style={styles.header}>
              <View style={{ flex: 1, minWidth: 0 }}>
                {title ? <Text style={styles.title}>{title}</Text> : null}
                {subtitle ? (
                  <Text style={styles.subtitle} numberOfLines={2}>
                    {subtitle}
                  </Text>
                ) : null}
              </View>
              {rightAction}
              <Pressable
                onPress={onClose}
                style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <ArepIcon name="close" size={16} color={C.ink2} />
              </Pressable>
            </View>
          )}

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
            contentContainerStyle={styles.scrollContent}
          >
            {children}
          </ScrollView>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = themedStyles({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    alignSelf: 'center',
    width: '100%',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(14,17,17,0.44)',
  },
  panel: {
    width: '100%',
    maxWidth: 520,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 6,
    shadowColor: '#0E1111',
    shadowOpacity: 0.14,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -6 },
    elevation: 16,
  },
  handleWrap: { alignItems: 'center', paddingVertical: 8 },
  handle: { width: 38, height: 4, borderRadius: 2, backgroundColor: '#DCE3E0' },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, gap: 10 },
  title: { fontFamily: F.bold, fontSize: 20, color: C.ink, letterSpacing: -0.35 },
  subtitle: { fontFamily: F.regular, fontSize: 13, color: C.ink2, marginTop: 2 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: C.mist,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnPressed: { backgroundColor: C.recessed },
  scrollContent: { paddingBottom: 20 },
  footer: { paddingTop: 10, paddingBottom: 2 },
});
