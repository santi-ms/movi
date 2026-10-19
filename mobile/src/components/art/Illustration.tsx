import { Image } from 'expo-image';
import { View, type ImageStyle, type StyleProp } from 'react-native';

// Arte de design/illustrations (R-020), recortado y en WebP liviano por mobile/assets/illustrations.
const art = {
  welcome: { source: require('../../../assets/illustrations/welcome.webp'), ratio: 960 / 597 },
  'empty-history': { source: require('../../../assets/illustrations/empty-history.webp'), ratio: 480 / 322 },
  offline: { source: require('../../../assets/illustrations/offline.webp'), ratio: 480 / 656 },
  'location-unavailable': { source: require('../../../assets/illustrations/location-unavailable.webp'), ratio: 480 / 386 },
} as const;

export type IllustrationName = keyof typeof art;

/** Decorativa: el mensaje y la acción están en el texto de al lado, así que el lector de pantalla la omite. */
export function Illustration({ name, width, style }: { name: IllustrationName; width: number; style?: StyleProp<ImageStyle> }) {
  const { source, ratio } = art[name];
  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image source={source} style={[{ width, height: width / ratio }, style]} contentFit="contain" accessible={false} alt="" />
    </View>
  );
}
