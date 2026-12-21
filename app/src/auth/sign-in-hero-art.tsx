import { StyleSheet } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { HERO, HERO_CY, HERO_STARS } from '@/components/brand/hero-geometry';
import { BRAND } from '@/theme/tokens';

const { W, H, R, HORIZON, dawn, glow } = HERO;

/**
 * The night scene behind the logo on the sign-in screen: stars, a violet dawn glow and the
 * edge of a dark planet, in the logo's own colours. Purely decorative, and still: nothing
 * here moves, so it costs nothing per frame and needs nothing for Reduce Motion.
 */
export function SignInHeroArt() {
  return (
    <Svg
      style={StyleSheet.absoluteFill}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMax slice"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Defs>
        <RadialGradient id="dawn" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor={BRAND.beam} stopOpacity={glow.core} />
          <Stop offset="0.45" stopColor={BRAND.glow} stopOpacity={glow.mid} />
          <Stop offset="1" stopColor={BRAND.glow} stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="ground" x1="0" y1={HORIZON} x2="0" y2={H} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={BRAND.lensBarrel} />
          <Stop offset="0.35" stopColor={BRAND.lensBody} />
          <Stop offset="1" stopColor={BRAND.night} />
        </LinearGradient>
        <LinearGradient id="rim" x1="0" y1="0" x2={W} y2="0" gradientUnits="userSpaceOnUse">
          <Stop offset="0.05" stopColor={BRAND.rim} stopOpacity={0} />
          <Stop offset="0.5" stopColor={BRAND.rim} stopOpacity={1} />
          <Stop offset="0.95" stopColor={BRAND.rim} stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id="shine" x1="0" y1="0" x2={W} y2="0" gradientUnits="userSpaceOnUse">
          <Stop offset="0.3" stopColor={BRAND.glint} stopOpacity={0} />
          <Stop offset="0.5" stopColor={BRAND.glint} stopOpacity={glow.shine} />
          <Stop offset="0.7" stopColor={BRAND.glint} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x={-W} y={-H} width={W * 3} height={H * 3} fill={BRAND.night} />
      {HERO_STARS.map(([x, y, r, o]) => (
        <Circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={BRAND.house} opacity={o} />
      ))}
      {/* Dawn behind the horizon. */}
      <Ellipse cx={W / 2} cy={HORIZON - dawn.lift} rx={dawn.rx} ry={dawn.ry} fill="url(#dawn)" />
      {/* The planet, then its lit edge: a violet rim with a brighter white line at the top. */}
      <Circle cx={W / 2} cy={HERO_CY} r={R} fill="url(#ground)" />
      <Circle cx={W / 2} cy={HERO_CY} r={R} fill="none" stroke="url(#rim)" strokeWidth={glow.bloomWidth} opacity={glow.bloomOpacity} />
      <Circle cx={W / 2} cy={HERO_CY} r={R} fill="none" stroke="url(#rim)" strokeWidth={glow.rimWidth} />
      <Circle cx={W / 2} cy={HERO_CY} r={R - 0.5} fill="none" stroke="url(#shine)" strokeWidth={1} />
    </Svg>
  );
}
