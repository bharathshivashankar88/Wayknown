import { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';

import { colors } from '@/lib/theme';

/**
 * The country scene. All stage images are stacked; each brighter one fades in
 * over the last when its stage is reached, so the country lights up.
 */
export function RevealScene({ images, stage, label }: { images?: ImageSourcePropType[]; stage: number; label: string }) {
  const fades = useRef([0, 1, 2, 3, 4].map((i) => new Animated.Value(i === 0 ? 1 : 0))).current;

  useEffect(() => {
    Animated.parallel(
      fades.map((v, i) =>
        Animated.timing(v, {
          toValue: i <= stage ? 1 : 0,
          duration: 1400,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
      ),
    ).start();
  }, [stage, fades]);

  return (
    <View style={StyleSheet.absoluteFill} accessible accessibilityRole="image" accessibilityLabel={label}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.night }]} />
      {images?.map((src, i) => (
        <Animated.View key={i} style={[StyleSheet.absoluteFill, { opacity: fades[i] }]}>
          <Image source={src} style={styles.img} resizeMode="cover" />
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  img: { width: '100%', height: '100%' },
});
