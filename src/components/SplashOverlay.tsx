import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { C, F } from '../theme';
import { ArepLogo } from './BrandMark';

const DOG_HAPPY = require('../../assets/arep/happy.png');

interface Props {
  onFinish: () => void;
}

/**
 * Full-screen Maya Emerald splash art with spring entrance and smooth fade-out.
 */
export const SplashOverlay: React.FC<Props> = ({ onFinish }) => {
  const opacity = useRef(new Animated.Value(1)).current;
  const scale = useRef(new Animated.Value(0.86)).current;
  const textY = useRef(new Animated.Value(14)).current;
  const textOp = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.spring(scale, { toValue: 1, speed: 12, bounciness: 8, useNativeDriver: true }),
        Animated.timing(textY, { toValue: 0, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(textOp, { toValue: 1, duration: 420, useNativeDriver: true }),
      ]),
      Animated.delay(680),
      Animated.timing(opacity, { toValue: 0, duration: 320, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start(() => onFinish());
  }, [onFinish, opacity, scale, textOp, textY]);

  return (
    <Animated.View style={[styles.root, { opacity }]}>
      <Animated.View style={[styles.artWrap, { transform: [{ scale }] }]}>
        <View style={styles.halo} />
        <Image source={DOG_HAPPY} style={styles.dog} resizeMode="contain" />
      </Animated.View>
      <Animated.View style={[styles.brandWrap, { opacity: textOp, transform: [{ translateY: textY }] }]}>
        <ArepLogo size={38} light showMark={false} />
        <Text style={styles.tagline}>Your intelligent money companion</Text>
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    backgroundColor: C.accent,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 99,
  },
  artWrap: { alignItems: 'center', justifyContent: 'center', width: 220, height: 220 },
  halo: { position: 'absolute', width: 176, height: 176, borderRadius: 88, backgroundColor: 'rgba(255,255,255,0.16)' },
  dog: { width: 196, height: 196 },
  brandWrap: { alignItems: 'center', marginTop: 10, gap: 6 },
  tagline: { fontFamily: F.medium, fontSize: 15, color: '#D1FAE5', letterSpacing: 0.1 },
});
