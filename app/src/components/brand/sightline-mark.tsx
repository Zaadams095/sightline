import { StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, RadialGradient, Stop } from 'react-native-svg';

import { BEAM, beamArc, beamPolygon, BLADE, BLADE_COUNT, GLINT, GLOW, GRID, HOUSE, LENS } from '@/components/brand/mark-geometry';
import { BRAND } from '@/theme/tokens';

export type MarkPart = 'glow' | 'beam' | 'house' | 'lens' | 'blades' | 'lid' | 'glint';

/** Drawing order, back to front. */
export const MARK_PARTS: MarkPart[] = ['glow', 'beam', 'house', 'lens', 'blades', 'lid', 'glint'];

/**
 * One part of the mark, drawn over the whole 64-unit grid at `size` points, so separate parts
 * can be stacked and animated on their own and still line up exactly.
 */
export function MarkPartSvg({ part, size }: { part: MarkPart; size: number }) {
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${GRID} ${GRID}`}>
      <PartShapes part={part} />
    </Svg>
  );
}

function PartShapes({ part }: { part: MarkPart }) {
  switch (part) {
    case 'glow':
      return (
        <>
          <Defs>
            <RadialGradient id="glow" cx={GLOW.cx} cy={GLOW.cy} r={GLOW.r} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={BRAND.glow} stopOpacity={0.9} />
              <Stop offset="0.45" stopColor={BRAND.glow} stopOpacity={0.4} />
              <Stop offset="1" stopColor={BRAND.glow} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={GLOW.cx} cy={GLOW.cy} r={GLOW.r} fill="url(#glow)" />
        </>
      );
    case 'beam':
      return (
        <>
          <Defs>
            <LinearGradient id="beam" x1="0" y1={BEAM.apex.y} x2="0" y2={BEAM.apex.y + BEAM.depth} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={BRAND.beam} stopOpacity={0.95} />
              <Stop offset="0.55" stopColor={BRAND.beam} stopOpacity={0.6} />
              <Stop offset="1" stopColor={BRAND.beam} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Polygon points={beamPolygon()} fill="url(#beam)" />
          <Path d={beamArc()} stroke={BRAND.rim} strokeWidth={BEAM.arc.width} strokeOpacity={0.85} fill="none" strokeLinecap="round" />
        </>
      );
    case 'house':
      return <Path d={HOUSE.d} stroke={BRAND.house} strokeWidth={HOUSE.width} strokeLinecap="round" strokeLinejoin="round" fill="none" />;
    case 'lens':
      return (
        <>
          <Circle cx={LENS.cx} cy={LENS.cy} r={LENS.body} fill={BRAND.lensBody} stroke={BRAND.rim} strokeWidth={LENS.rimWidth} />
          <Circle cx={LENS.cx} cy={LENS.cy} r={LENS.barrel} fill={BRAND.lensBarrel} />
          <Circle cx={LENS.cx} cy={LENS.cy} r={LENS.glass} fill={BRAND.lensGlass} />
        </>
      );
    case 'blades':
      return (
        <G transform={`translate(${LENS.cx} ${LENS.cy})`}>
          {Array.from({ length: BLADE_COUNT }, (_, k) => (
            <Path key={k} d={BLADE} fill={BRAND.blade} transform={`rotate(${(360 / BLADE_COUNT) * k})`} />
          ))}
          <Circle r={LENS.hole} fill={BRAND.lensBody} />
        </G>
      );
    case 'lid':
      // The closed iris: a dark disc that grows from the centre over the blades.
      return <Circle cx={LENS.cx} cy={LENS.cy} r={LENS.glass} fill={BRAND.lensBody} />;
    case 'glint':
      return (
        <Ellipse
          cx={GLINT.cx}
          cy={GLINT.cy}
          rx={GLINT.rx}
          ry={GLINT.ry}
          fill={BRAND.glint}
          fillOpacity={0.9}
          transform={`rotate(${GLINT.rotate} ${GLINT.cx} ${GLINT.cy})`}
        />
      );
  }
}

/** The whole mark at rest (no animation), e.g. on its tile once the opening is over. */
export function SightlineMark({ size, style }: { size: number; style?: ViewStyle }) {
  return (
    <View style={[{ width: size, height: size }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox={`0 0 ${GRID} ${GRID}`} style={StyleSheet.absoluteFill}>
        {MARK_PARTS.filter((p) => p !== 'lid').map((p) => (
          <G key={p}>
            <PartShapes part={p} />
          </G>
        ))}
      </Svg>
    </View>
  );
}
