import { Image } from 'expo-image';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { HOUSE, LENS } from '@/components/brand/mark-geometry';
import { openingFrame } from '@/components/brand/opening-frame';
import { REST_MARK, REST_TILE, REST_TILE_RADIUS } from '@/components/brand/opening-timeline';
import { MarkPartSvg, type MarkPart } from '@/components/brand/sightline-mark';
import { BRAND } from '@/theme/tokens';

/**
 * The launch image's size on screen, from app.json → expo-splash-screen: `imageWidth` 300 on
 * iOS and 288 on Android, drawn centred on the full screen. The image is square (1536 px), so
 * the 64-unit grid is 300 pt wide here: 1 unit = 300 / 64 = 4.6875 pt (= 24 image px). Our
 * first frame draws the same image at the same size and centre, so the swap can't be seen.
 */
export const SPLASH_SIZE = Platform.OS === 'android' ? 288 : 300;
export const SPLASH_IMAGE = require('../../assets/images/splash-logo.png');

/** Where the logo comes to rest: the centre of its tile, in window coordinates. */
export interface RestPoint {
  x: number;
  y: number;
}

interface Props {
  /** Milliseconds into the opening, driven on the UI thread. */
  clock: SharedValue<number>;
  rest: RestPoint;
  onImageReady: () => void;
}

/**
 * Everything of the opening that sits above the sign-in screen: the launch-screen night, the
 * launch image, the logo in parts, and the tile it lands on. Removed entirely once it's over.
 */
export function SignInOpening({ clock, rest, onImageReady }: Props) {
  const { width, height } = useWindowDimensions();
  const S = SPLASH_SIZE;
  // Centred like the native splash (on the full window, status bar included).
  const left = (width - S) / 2;
  const top = (height - S) / 2;
  const restScale = REST_MARK / S;

  const nightStyle = useAnimatedStyle(() => {
    const f = openingFrame(clock.value);
    return { opacity: f.night, display: f.night > 0 ? 'flex' : 'none' };
  });
  const rasterStyle = useAnimatedStyle(() => {
    const f = openingFrame(clock.value);
    return { opacity: f.raster, display: f.raster > 0 ? 'flex' : 'none' };
  });
  // The whole mark moves as one: from the middle of the screen to the tile.
  const markStyle = useAnimatedStyle(() => {
    const g = openingFrame(clock.value).glide;
    return {
      transform: [{ translateX: g * (rest.x - width / 2) }, { translateY: g * (rest.y - height / 2) }, { scale: 1 + g * (restScale - 1) }],
    };
  });
  // Not drawn at all before it starts: a transparent tile can still leave a trace.
  const badgeStyle = useAnimatedStyle(() => {
    const f = openingFrame(clock.value);
    return { opacity: f.badgeOpacity, display: f.badgeOpacity > 0 ? 'flex' : 'none', transform: [{ scale: f.badgeScale }] };
  });

  // Pivots in points within the mark (transformOrigin is relative to each layer's own box).
  const u = (v: number) => (v * S) / 64;
  const lensPivot = `${u(LENS.cx)}px ${u(LENS.cy)}px`;
  const housePivot = `${u(HOUSE.base.x)}px ${u(HOUSE.base.y)}px`;

  const beamStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${openingFrame(clock.value).beamDeg}deg` }] }));
  const houseStyle = useAnimatedStyle(() => {
    const f = openingFrame(clock.value);
    return { transform: [{ scaleX: f.houseX }, { scaleY: f.houseY }] };
  });
  const bladesStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${openingFrame(clock.value).bladesDeg}deg` }] }));
  const lidStyle = useAnimatedStyle(() => {
    const lid = openingFrame(clock.value).lid;
    return { opacity: lid > 0 ? 1 : 0, display: lid > 0 ? 'flex' : 'none', transform: [{ scale: lid }] };
  });

  const layer = (part: MarkPart, style?: object, origin?: string) => (
    <Animated.View key={part} style={[StyleSheet.absoluteFill, origin ? { transformOrigin: origin } : null, style]}>
      <MarkPartSvg part={part} size={S} />
    </Animated.View>
  );

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, styles.night, nightStyle]} />
      <Animated.View
        style={[
          styles.badge,
          { left: rest.x - REST_TILE / 2, top: rest.y - REST_TILE / 2, width: REST_TILE, height: REST_TILE, borderRadius: REST_TILE_RADIUS },
          badgeStyle,
        ]}
      />
      <Animated.View style={[{ position: 'absolute', left, top, width: S, height: S }, markStyle]}>
        {layer('glow')}
        {layer('beam', beamStyle, lensPivot)}
        {layer('house', houseStyle, housePivot)}
        {layer('lens')}
        {layer('blades', bladesStyle, lensPivot)}
        {layer('lid', lidStyle, lensPivot)}
        {layer('glint')}
        {/* The launch image itself, on top until the handoff: identical to the native splash. */}
        <Animated.View style={[StyleSheet.absoluteFill, rasterStyle]}>
          <Image
            source={SPLASH_IMAGE}
            style={{ width: S, height: S }}
            contentFit="contain"
            priority="high"
            onLoad={onImageReady}
            onError={onImageReady}
            accessibilityIgnoresInvertColors
          />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  night: { backgroundColor: BRAND.night },
  badge: { position: 'absolute', backgroundColor: BRAND.tile, borderWidth: 1, borderColor: BRAND.tileEdge },
});
