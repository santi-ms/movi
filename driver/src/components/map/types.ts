import type { ReactNode, Ref } from 'react';

import type { LatLng } from '@/lib/types';

export type EdgePadding = { top: number; right: number; bottom: number; left: number };

export type MoviMapHandle = {
  /** Encuadra todos los puntos dejando libre el espacio del panel y los botones. */
  fitTo: (points: LatLng[], padding: EdgePadding, animated?: boolean) => void;
  /** Centra en un punto. `zoom` aproximado tipo Google (15 = barrio). */
  centerOn: (point: LatLng, zoom?: number, animated?: boolean) => void;
  /** Coordenada que está debajo de un punto de la pantalla (para el pin de "elegir en el mapa"). */
  coordinateAt: (point: { x: number; y: number }) => Promise<LatLng | null>;
  /** Punto de pantalla de una coordenada (para dibujar overlays animados encima). */
  pointOf: (coordinate: LatLng) => Promise<{ x: number; y: number } | null>;
};

export type MoviMapProps = {
  ref?: Ref<MoviMapHandle>;
  initialCenter: LatLng;
  children?: ReactNode;
  /** Zona tapada por el panel inferior y el encabezado. */
  padding: EdgePadding;
  showsUserLocation?: boolean;
  interactive?: boolean;
  onRegionChangeStart?: () => void;
  onRegionChangeEnd?: (center: LatLng) => void;
  onUserPan?: () => void;
};

export type MapMarkerProps = {
  coordinate: LatLng;
  children: ReactNode;
  /** 0..1 del ancho/alto del contenido que coincide con la coordenada. Por defecto, el centro. */
  anchor?: { x: number; y: number };
  /** Tamaño aproximado del contenido (necesario para anclar en Apple Maps). */
  size?: { width: number; height: number };
  zIndex?: number;
  /** true si el contenido se anima (auto que rota, radar). */
  live?: boolean;
  onPress?: () => void;
};

export type MapRouteProps = {
  points: LatLng[];
  color: string;
  width?: number;
  dashed?: boolean;
  /** Dibuja la línea progresivamente al aparecer. */
  animateIn?: boolean;
  zIndex?: number;
};
