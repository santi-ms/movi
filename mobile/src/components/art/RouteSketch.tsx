import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { decodePolyline, sketchPath } from '@/lib/geo';
import { radius, useTheme } from '@/theme';

/** Miniatura del recorrido dibujada en SVG (liviana, sin cargar un mapa). */
export function RouteSketch({ polyline, size = 64, faded }: { polyline: string; size?: number; faded?: boolean }) {
  const t = useTheme();
  const { d, start, end } = sketchPath(decodePolyline(polyline), size, size, 12);
  return (
    <View style={{ width: size, height: size, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: t.bgSubtle, opacity: faded ? 0.55 : 1 }} accessibilityElementsHidden>
      <Svg width={size} height={size}>
        <Path d={d} stroke={t.text} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Circle cx={start.x} cy={start.y} r={4} fill={t.bgElevated} stroke={t.text} strokeWidth={2.5} />
        <Rect x={end.x - 4} y={end.y - 4} width={8} height={8} rx={2} fill={t.text} />
      </Svg>
    </View>
  );
}
