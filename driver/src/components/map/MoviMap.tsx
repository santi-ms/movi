import { useImperativeHandle, useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_DEFAULT, PROVIDER_GOOGLE, type Region } from 'react-native-maps';

import { config } from '@/config';
import { toMapCoord } from '@/lib/geo';
import type { LatLng } from '@/lib/types';
import { useTheme } from '@/theme';

import { darkMapStyle, lightMapStyle } from './mapStyle';
import type { MapMarkerProps, MapRouteProps, MoviMapProps } from './types';
import { useProgressivePoints } from './useProgressivePoints';

// Google en Android siempre; en iOS solo si se compiló con la clave (no funciona en Expo Go).
const provider = Platform.OS === 'android' || config.googleMapsOnIos ? PROVIDER_GOOGLE : PROVIDER_DEFAULT;

const zoomToDelta = (zoom: number) => 360 / 2 ** zoom;
// Google usa `zoom`; Apple Maps usa `altitude` (metros). Mandamos ambos.
const camera = (p: LatLng, zoom: number) => ({ center: toMapCoord(p), zoom, altitude: 40_000_000 / 2 ** zoom, heading: 0, pitch: 0 });

export function MoviMap({
  ref,
  initialCenter,
  children,
  padding,
  showsUserLocation = true,
  interactive = true,
  onRegionChangeStart,
  onRegionChangeEnd,
  onUserPan,
}: MoviMapProps) {
  const t = useTheme();
  const map = useRef<MapView>(null);
  const [initialRegion] = useState<Region>(() => ({
    latitude: initialCenter.lat,
    longitude: initialCenter.lng,
    latitudeDelta: zoomToDelta(15.2),
    longitudeDelta: zoomToDelta(15.2),
  }));

  useImperativeHandle(ref, () => ({
    fitTo: (points, edge, animated = true) => {
      if (points.length === 0) return;
      if (points.length === 1) {
        const p = points[0]!;
        map.current?.animateCamera(camera(p, 16), { duration: animated ? 650 : 0 });
        return;
      }
      map.current?.fitToCoordinates(points.map(toMapCoord), { edgePadding: edge, animated });
    },
    centerOn: (point, zoom = 15.6, animated = true) => {
      map.current?.animateCamera(camera(point, zoom), { duration: animated ? 650 : 0 });
    },
    coordinateAt: async (point) => {
      const c = await map.current?.coordinateForPoint(point).catch(() => null);
      return c ? { lat: c.latitude, lng: c.longitude } : null;
    },
    pointOf: async (coordinate) => (await map.current?.pointForCoordinate(toMapCoord(coordinate)).catch(() => null)) ?? null,
  }));

  return (
    <MapView
      ref={map}
      provider={provider}
      style={StyleSheet.absoluteFill}
      initialRegion={initialRegion}
      mapPadding={padding}
      showsUserLocation={showsUserLocation}
      showsMyLocationButton={false}
      showsCompass={false}
      showsScale={false}
      toolbarEnabled={false}
      pitchEnabled={false}
      rotateEnabled={false}
      scrollEnabled={interactive}
      zoomEnabled={interactive}
      userInterfaceStyle={t.scheme}
      customMapStyle={provider === PROVIDER_GOOGLE ? (t.scheme === 'dark' ? darkMapStyle : lightMapStyle) : undefined}
      onPanDrag={onUserPan}
      onRegionChange={(_, details) => {
        if (details?.isGesture) onRegionChangeStart?.();
      }}
      onRegionChangeComplete={(r) => onRegionChangeEnd?.({ lat: r.latitude, lng: r.longitude })}>
      {children}
    </MapView>
  );
}

export function MapMarker({ coordinate, children, anchor = { x: 0.5, y: 0.5 }, size, zIndex, live, onPress }: MapMarkerProps) {
  // Apple Maps ancla con desplazamiento en puntos; Google con fracciones.
  const centerOffset = size ? { x: (0.5 - anchor.x) * size.width, y: (0.5 - anchor.y) * size.height } : undefined;
  return (
    <Marker
      coordinate={toMapCoord(coordinate)}
      anchor={anchor}
      centerOffset={centerOffset}
      zIndex={zIndex}
      tracksViewChanges={live ?? Platform.OS !== 'android'}
      onPress={onPress}>
      {children as ReactNode}
    </Marker>
  );
}

export function MapRoute({ points, color, width = 5, dashed, animateIn, zIndex }: MapRouteProps) {
  const visible = useProgressivePoints(points, animateIn ?? false);
  if (visible.length < 2) return null;
  return (
    <Polyline
      coordinates={visible.map((p: LatLng) => toMapCoord(p))}
      strokeColor={color}
      strokeWidth={width}
      lineCap="round"
      lineJoin="round"
      lineDashPattern={dashed ? [2, 8] : undefined}
      zIndex={zIndex}
    />
  );
}
