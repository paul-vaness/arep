import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, Pressable, type ImageSourcePropType } from 'react-native';
import type { Mood } from '../ai/fuzzy/moneyHealth';

export type ArepPose = 'calm' | 'happy' | 'alert' | 'celebrating';

const POSES: Record<ArepPose, ImageSourcePropType> = {
  calm: require('../../assets/arep/calm.png'),
  happy: require('../../assets/arep/happy.png'),
  alert: require('../../assets/arep/alert.png'),
  celebrating: require('../../assets/arep/celebrating.png'),
};

export function moodToPose(mood: Mood): ArepPose {
  if (mood === 'party') return 'celebrating';
  if (mood === 'happy') return 'happy';
  if (mood === 'okay') return 'calm';
  return 'alert';
}

interface Props {
  mood?: Mood;
  pose?: ArepPose;
  size?: number;
  animate?: boolean;
  /** Increment on user actions to trigger an immediate squash, spring hop, and wiggle. */
  reactionKey?: number;
  /** Optional direct touch handler so tapping Arep feels alive and physical. */
  onPress?: () => void;
}

/**
 * Tactile 3D matte-clay dog companion ("Arep") with continuous breathing/sway idle motion
 * and springy touch + action reactions.
 */
export const ArepMascot: React.FC<Props> = ({
  mood = 'okay',
  pose,
  size = 186,
  animate = true,
  reactionKey,
  onPress,
}) => {
  const idleY = useRef(new Animated.Value(0)).current;
  const idleBreath = useRef(new Animated.Value(1)).current;
  const idleSway = useRef(new Animated.Value(0)).current;
  const hopY = useRef(new Animated.Value(0)).current;
  const scaleX = useRef(new Animated.Value(1)).current;
  const scaleY = useRef(new Animated.Value(1)).current;
  const reactTilt = useRef(new Animated.Value(0)).current;
  const prevKey = useRef(reactionKey);

  const resolved = pose ?? moodToPose(mood);

  // Continuous living idle loop: gentle float + breathing + subtle curious tilt sway
  useEffect(() => {
    if (!animate) return;
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(idleY, { toValue: -5, duration: 1550, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(idleY, { toValue: 0, duration: 1550, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    const breathLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(idleBreath, { toValue: 1.028, duration: 1550, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(idleBreath, { toValue: 0.992, duration: 1550, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    const swayLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(idleSway, { toValue: 1, duration: 2400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(idleSway, { toValue: -1, duration: 2400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(idleSway, { toValue: 0, duration: 2000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    floatLoop.start();
    breathLoop.start();
    swayLoop.start();
    return () => {
      floatLoop.stop();
      breathLoop.stop();
      swayLoop.stop();
    };
  }, [animate, idleY, idleBreath, idleSway]);

  const playBounce = () => {
    hopY.stopAnimation();
    scaleX.stopAnimation();
    scaleY.stopAnimation();
    reactTilt.stopAnimation();

    Animated.sequence([
      // Quick tactile anticipation squash
      Animated.parallel([
        Animated.timing(scaleX, { toValue: 1.1, duration: 70, useNativeDriver: true }),
        Animated.timing(scaleY, { toValue: 0.9, duration: 70, useNativeDriver: true }),
      ]),
      // Joyful spring hop + wiggle
      Animated.parallel([
        Animated.sequence([
          Animated.timing(hopY, { toValue: -18, duration: 165, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.spring(hopY, { toValue: 0, speed: 15, bounciness: 11, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.timing(scaleX, { toValue: 0.95, duration: 120, useNativeDriver: true }),
          Animated.spring(scaleX, { toValue: 1, speed: 18, bounciness: 9, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.timing(scaleY, { toValue: 1.07, duration: 120, useNativeDriver: true }),
          Animated.spring(scaleY, { toValue: 1, speed: 18, bounciness: 9, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.timing(reactTilt, { toValue: -1, duration: 90, useNativeDriver: true }),
          Animated.timing(reactTilt, { toValue: 1, duration: 110, useNativeDriver: true }),
          Animated.spring(reactTilt, { toValue: 0, speed: 18, bounciness: 8, useNativeDriver: true }),
        ]),
      ]),
    ]).start();
  };

  useEffect(() => {
    if (reactionKey === undefined || reactionKey === prevKey.current) return;
    prevKey.current = reactionKey;
    playBounce();
  }, [reactionKey]);

  const combinedTilt = Animated.add(idleSway, Animated.multiply(reactTilt, 3));
  const rotate = combinedTilt.interpolate({
    inputRange: [-4, 4],
    outputRange: ['-7deg', '7deg'],
  });

  const body = (
    <Animated.View
      style={{
        width: size,
        height: size,
        transform: [
          { translateY: Animated.add(idleY, hopY) },
          { scaleX: Animated.multiply(scaleX, idleBreath) },
          { scaleY: Animated.multiply(scaleY, idleBreath) },
          { rotate },
        ],
      }}
    >
      <Image source={POSES[resolved]} style={{ width: size, height: size }} resizeMode="contain" />
    </Animated.View>
  );

  if (!onPress) return body;
  return (
    <Pressable
      onPressIn={() => {
        Animated.parallel([
          Animated.timing(scaleX, { toValue: 1.07, duration: 80, useNativeDriver: true }),
          Animated.timing(scaleY, { toValue: 0.93, duration: 80, useNativeDriver: true }),
        ]).start();
      }}
      onPress={() => {
        playBounce();
        onPress();
      }}
    >
      {body}
    </Pressable>
  );
};
