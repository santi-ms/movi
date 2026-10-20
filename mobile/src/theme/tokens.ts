/**
 * Sistema de diseño de MOVI.
 * Identidad: negro tinta + amarillo MOVI (guiño al taxi argentino), mucho aire,
 * tipografía geométrica y legible (Figtree) y superficies limpias sobre el mapa.
 */

export const brand = {
  yellow: '#FFC915',
  yellowDeep: '#F2B600',
  yellowSoft: '#FFF4CC',
  ink: '#0E0F13',
};

/** Colores de terceros, ajustados para texto blanco legible (WCAG AA ≥ 4.5:1). */
export const partner = {
  mercadoPago: '#0069AD',
};

const light = {
  scheme: 'light' as const,
  bg: '#FFFFFF',
  bgElevated: '#FFFFFF',
  bgSubtle: '#F3F4F6',
  bgMuted: '#E9EAEE',
  bgInverse: brand.ink,
  border: '#E5E6EB',
  borderStrong: '#CFD1D8',
  /** Trazo de controles sin selección (estrellas vacías): ≥ 3:1 sobre el fondo. */
  control: '#878A96',
  text: brand.ink,
  textSecondary: '#4D505C',
  textTertiary: '#666A76',
  textInverse: '#FFFFFF',
  primary: brand.ink,
  onPrimary: '#FFFFFF',
  primaryPressed: '#2A2C33',
  accent: brand.yellow,
  onAccent: '#1A1500',
  accentSoft: brand.yellowSoft,
  success: '#117A3E',
  successSoft: '#E6F6EC',
  danger: '#C2262C',
  dangerSoft: '#FDECEC',
  info: '#1D4ED8',
  infoSoft: '#E8EFFE',
  route: brand.ink,
  routeMuted: 'rgba(14,15,19,0.28)',
  mapOverlay: 'rgba(255,255,255,0.86)',
  scrim: 'rgba(8,9,12,0.42)',
  shadow: '#0B0C10',
};

export type Palette = Omit<typeof light, 'scheme'> & { scheme: 'light' | 'dark' };

const dark: Palette = {
  scheme: 'dark',
  bg: '#0A0B0E',
  bgElevated: '#15161B',
  bgSubtle: '#1C1D24',
  bgMuted: '#26272F',
  bgInverse: '#FFFFFF',
  border: '#2A2B33',
  borderStrong: '#3A3B45',
  control: '#6B6E79',
  text: '#F4F5F7',
  textSecondary: '#A6A8B3',
  textTertiary: '#8F929E',
  textInverse: brand.ink,
  primary: '#FFFFFF',
  onPrimary: brand.ink,
  primaryPressed: '#DADBE0',
  accent: brand.yellow,
  onAccent: '#1A1500',
  accentSoft: 'rgba(255,201,21,0.14)',
  success: '#3DD27A',
  successSoft: 'rgba(61,210,122,0.14)',
  danger: '#FF6369',
  dangerSoft: 'rgba(255,99,105,0.14)',
  info: '#6E9BFF',
  infoSoft: 'rgba(110,155,255,0.14)',
  route: '#FFFFFF',
  routeMuted: 'rgba(255,255,255,0.32)',
  mapOverlay: 'rgba(21,22,27,0.86)',
  scrim: 'rgba(0,0,0,0.6)',
  shadow: '#000000',
};

export const palettes = { light, dark };

export const space = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

/** Margen lateral estándar de pantallas y paneles. */
export const gutter = 20;

export const radius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 28,
  sheet: 32,
  pill: 999,
} as const;

export const font = {
  regular: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  semibold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
  extrabold: 'Figtree_800ExtraBold',
} as const;

/**
 * Solo para pruebas en la vista web (`EXPO_PUBLIC_FONT_SCALE`, ver docs/UX.md): simula el texto grande de iOS, que en
 * el teléfono aplica el sistema hasta el tope `maxFontSizeMultiplier` de `Text`. Sin la variable, o fuera de la web,
 * no hace nada.
 */
export const emulatedTextScale = typeof document !== 'undefined' ? Number(process.env.EXPO_PUBLIC_FONT_SCALE) || 1 : 1;
/** Tope del texto ampliado por el sistema (Texto más grande de iOS): hasta ×1,4 los paneles y botones se acomodan. */
export const maxTextScale = 1.4;
const scaled = <T extends { fontSize: number; lineHeight: number }>(style: T): T =>
  emulatedTextScale === 1 ? style : { ...style, fontSize: style.fontSize * emulatedTextScale, lineHeight: style.lineHeight * emulatedTextScale };

export const type = {
  display: scaled({ fontFamily: font.extrabold, fontSize: 38, lineHeight: 42, letterSpacing: -1 }),
  title1: scaled({ fontFamily: font.extrabold, fontSize: 29, lineHeight: 35, letterSpacing: -0.6 }),
  title2: scaled({ fontFamily: font.bold, fontSize: 23, lineHeight: 29, letterSpacing: -0.35 }),
  title3: scaled({ fontFamily: font.bold, fontSize: 19, lineHeight: 25, letterSpacing: -0.2 }),
  headline: scaled({ fontFamily: font.semibold, fontSize: 17, lineHeight: 22, letterSpacing: -0.1 }),
  body: scaled({ fontFamily: font.medium, fontSize: 17, lineHeight: 24, letterSpacing: 0 }),
  callout: scaled({ fontFamily: font.medium, fontSize: 16, lineHeight: 22, letterSpacing: 0 }),
  subhead: scaled({ fontFamily: font.medium, fontSize: 15, lineHeight: 20, letterSpacing: 0 }),
  footnote: scaled({ fontFamily: font.medium, fontSize: 14, lineHeight: 19, letterSpacing: 0 }),
  caption: scaled({ fontFamily: font.semibold, fontSize: 12.5, lineHeight: 16, letterSpacing: 0.1 }),
  overline: scaled({ fontFamily: font.bold, fontSize: 11, lineHeight: 14, letterSpacing: 0.9, textTransform: 'uppercase' as const }),
  price: scaled({ fontFamily: font.extrabold, fontSize: 18, lineHeight: 23, letterSpacing: -0.2 }),
} as const;

export type TypeVariant = keyof typeof type;

/** Curvas de animación compartidas: todo el producto se mueve igual. */
export const motion = {
  snappy: { damping: 30, stiffness: 260, mass: 0.9 },
  gentle: { damping: 24, stiffness: 160, mass: 1 },
  bouncy: { damping: 20, stiffness: 220, mass: 0.8 },
  sheet: { damping: 26, stiffness: 230, mass: 1 },
} as const;
