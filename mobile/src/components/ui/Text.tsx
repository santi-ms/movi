import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import { font, maxTextScale, type, useTheme, type Palette, type TypeVariant } from '@/theme';

type ColorKey = 'text' | 'textSecondary' | 'textTertiary' | 'textInverse' | 'onPrimary' | 'onAccent' | 'success' | 'danger' | 'info' | 'accent';

export type TextProps = RNTextProps & {
  variant?: TypeVariant;
  color?: ColorKey | (string & {});
  weight?: keyof typeof font;
  align?: TextStyle['textAlign'];
  tabular?: boolean;
};

export function Text({ variant = 'body', color = 'text', weight, align, tabular, style, ...rest }: TextProps) {
  const t = useTheme();
  const resolved = color in t ? (t[color as keyof Palette] as string) : color;
  return (
    <RNText
      maxFontSizeMultiplier={maxTextScale}
      {...rest}
      style={[
        type[variant],
        { color: resolved },
        weight && { fontFamily: font[weight] },
        align && { textAlign: align },
        tabular && { fontVariant: ['tabular-nums'] },
        style,
      ]}
    />
  );
}
