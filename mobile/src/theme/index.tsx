import { createContext, use, type ReactNode } from 'react';
import { Platform, useColorScheme, useWindowDimensions, type ViewStyle } from 'react-native';

import { usePrefs } from '@/store/prefs';

import { emulatedTextScale, maxTextScale, palettes, type Palette } from './tokens';

export * from './tokens';

const ThemeContext = createContext<Palette>(palettes.light);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const appearance = usePrefs((s) => s.appearance);
  const scheme = appearance === 'system' ? (system === 'dark' ? 'dark' : 'light') : appearance;
  return <ThemeContext value={palettes[scheme]}>{children}</ThemeContext>;
}

export function useTheme() {
  return use(ThemeContext);
}

/** Escala de texto efectiva: la del sistema (Texto más grande de iOS) hasta el tope, o la simulada en la web de pruebas. */
export function useTextScale() {
  const { fontScale } = useWindowDimensions();
  return emulatedTextScale !== 1 ? emulatedTextScale : Math.min(fontScale, maxTextScale);
}

/** Sombra suave y consistente entre plataformas. */
export function elevation(level: 1 | 2 | 3, t: Palette): ViewStyle {
  const dark = t.scheme === 'dark';
  const map = {
    1: { y: 2, blur: 8, opacity: dark ? 0.5 : 0.08, android: 2 },
    2: { y: 6, blur: 18, opacity: dark ? 0.55 : 0.12, android: 6 },
    3: { y: 12, blur: 32, opacity: dark ? 0.6 : 0.18, android: 12 },
  }[level];
  return Platform.select<ViewStyle>({
    android: { elevation: map.android },
    web: { boxShadow: `0px ${map.y}px ${map.blur}px rgba(0,0,0,${map.opacity})` } as ViewStyle,
    default: {
      shadowColor: t.shadow,
      shadowOpacity: map.opacity,
      shadowRadius: map.blur / 2,
      shadowOffset: { width: 0, height: map.y },
    },
  });
}
