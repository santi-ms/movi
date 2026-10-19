import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { brand } from '@/theme';

// Trazos de design/brand/*.svg (arte de Codex, R-020). Mismo dibujo que el ícono de la app.
const ROUTE = 'M55 225 C90 225 110 210 110 170 V118 C110 22 240 22 240 118 V185 C240 275 370 275 370 185 V118 C370 22 500 22 500 118 V176';

function Route({ color }: { color: string }) {
  return (
    <G fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round">
      <Path d={ROUTE} strokeWidth={48} />
      <Circle cx={500} cy={220} r={28} strokeWidth={18} />
    </G>
  );
}

/** Símbolo: una "m" trazada como recorrido que termina en el destino. Sin fondo. */
export function RouteSymbol({ width = 120, color = brand.ink }: { width?: number; color?: string }) {
  return (
    <Svg width={width} height={width / 2} viewBox="0 0 600 300" accessibilityLabel="MOVI">
      <Route color={color} />
    </Svg>
  );
}

/** Ícono de la app: el símbolo sobre amarillo. */
export function LogoMark({ size = 56, background = brand.yellow, ink = brand.ink }: { size?: number; background?: string; ink?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024" accessibilityLabel="MOVI">
      <Rect width={1024} height={1024} rx={230} fill={background} />
      <G transform="translate(105 300) scale(1.4)">
        <Route color={ink} />
      </G>
    </Svg>
  );
}

/** Palabra "movi" (negra sobre claro, blanca sobre oscuro). `size` es el alto. */
export function Wordmark({ color = brand.ink, size = 34 }: { color?: string; size?: number }) {
  return (
    <Svg width={(size * 1075) / 360} height={size} viewBox="0 0 1075 360" accessibilityLabel="MOVI">
      <G fill="none" stroke={color} strokeWidth={72} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M70 280V170C70 65 220 65 220 170V280 M220 170C220 65 370 65 370 170V280" />
        <Circle cx={540} cy={190} r={90} />
        <Path d="M725 107L815 280L905 107 M1000 160V280" />
      </G>
      <Circle cx={1000} cy={65} r={37} fill={color} />
    </Svg>
  );
}
