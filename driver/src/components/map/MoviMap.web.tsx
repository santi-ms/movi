/**
 * Versión web del mapa (solo para vista previa en navegador durante el
 * desarrollo): teselas de OpenStreetMap + proyección Mercator propia. En el iPhone se
 * usa MoviMap.tsx con el mapa nativo.
 */
import { createContext, use, useImperativeHandle, useState } from 'react';
import { Image, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { LatLng } from '@/lib/types';
import { useTheme } from '@/theme';

import type { EdgePadding, MapMarkerProps, MapRouteProps, MoviMapProps } from './types';
import { useProgressivePoints } from './useProgressivePoints';

const TILE = 256;
const worldX = (lng: number, z: number) => ((lng + 180) / 360) * TILE * 2 ** z;
const worldY = (lat: number, z: number) => {
  const s = Math.sin((lat * Math.PI) / 180);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * TILE * 2 ** z;
};
const lngOf = (x: number, z: number) => (x / (TILE * 2 ** z)) * 360 - 180;
const latOf = (y: number, z: number) => {
  const n = Math.PI - (2 * Math.PI * y) / (TILE * 2 ** z);
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
};

type Viewport = { center: LatLng; zoom: number; w: number; h: number; padding: EdgePadding };
type Projector = ((p: LatLng) => { x: number; y: number }) & { w: number; h: number };
const Ctx = createContext<Projector | null>(null);

function projector(v: Viewport) {
  // El centro visible está desplazado por el padding (zona tapada por el panel).
  const cx = v.padding.left + (v.w - v.padding.left - v.padding.right) / 2;
  const cy = v.padding.top + (v.h - v.padding.top - v.padding.bottom) / 2;
  const ox = worldX(v.center.lng, v.zoom) - cx;
  const oy = worldY(v.center.lat, v.zoom) - cy;
  return Object.assign((p: LatLng) => ({ x: worldX(p.lng, v.zoom) - ox, y: worldY(p.lat, v.zoom) - oy }), { w: v.w, h: v.h });
}

export function MoviMap({ ref, initialCenter, children, padding }: MoviMapProps) {
  const t = useTheme();
  const [view, setView] = useState({ center: initialCenter, zoom: 15 });
  const [size, setSize] = useState({ w: 390, h: 800 });
  const vp: Viewport = { ...view, ...size, padding };
  const project = projector(vp);

  useImperativeHandle(ref, () => ({
    fitTo: (points, edge) => {
      if (points.length === 0) return;
      if (points.length === 1) return setView({ center: points[0]!, zoom: 16 });
      const lats = points.map((p) => p.lat);
      const lngs = points.map((p) => p.lng);
      const ne = { lat: Math.max(...lats), lng: Math.max(...lngs) };
      const sw = { lat: Math.min(...lats), lng: Math.min(...lngs) };
      const availW = Math.max(80, size.w - edge.left - edge.right - padding.left - padding.right);
      const availH = Math.max(80, size.h - edge.top - edge.bottom - padding.top - padding.bottom);
      let zoom = 18;
      while (zoom > 3) {
        const dx = worldX(ne.lng, zoom) - worldX(sw.lng, zoom);
        const dy = worldY(sw.lat, zoom) - worldY(ne.lat, zoom);
        if (dx <= availW && dy <= availH) break;
        zoom -= 0.25;
      }
      const midX = (worldX(ne.lng, zoom) + worldX(sw.lng, zoom)) / 2 + (edge.right - edge.left) / 2;
      const midY = (worldY(ne.lat, zoom) + worldY(sw.lat, zoom)) / 2 + (edge.bottom - edge.top) / 2;
      setView({ center: { lat: latOf(midY, zoom), lng: lngOf(midX, zoom) }, zoom });
    },
    centerOn: (point, zoom = 15.6) => setView({ center: point, zoom }),
    coordinateAt: async (point) => {
      const c = project(view.center);
      const zoom = view.zoom;
      return { lat: latOf(worldY(view.center.lat, zoom) + (point.y - c.y), zoom), lng: lngOf(worldX(view.center.lng, zoom) + (point.x - c.x), zoom) };
    },
    pointOf: async (coordinate) => project(coordinate),
  }));

  const z = Math.floor(view.zoom);
  const scale = 2 ** (view.zoom - z);
  const tl = { lat: latOf(worldY(view.center.lat, view.zoom) - size.h, view.zoom), lng: lngOf(worldX(view.center.lng, view.zoom) - size.w, view.zoom) };
  const br = { lat: latOf(worldY(view.center.lat, view.zoom) + size.h, view.zoom), lng: lngOf(worldX(view.center.lng, view.zoom) + size.w, view.zoom) };
  const tiles: { x: number; y: number; key: string }[] = [];
  const x0 = Math.floor(worldX(tl.lng, z) / TILE);
  const x1 = Math.floor(worldX(br.lng, z) / TILE);
  const y0 = Math.floor(worldY(tl.lat, z) / TILE);
  const y1 = Math.floor(worldY(br.lat, z) / TILE);
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) tiles.push({ x, y, key: `${z}/${x}/${y}` });

  const origin = project({ lat: latOf(0, z), lng: lngOf(0, z) });

  return (
    <View
      style={[StyleSheet.absoluteFill, { backgroundColor: t.scheme === 'dark' ? '#1b1c22' : '#eceae4', overflow: 'hidden' }]}
      onLayout={(e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {tiles.map((tile) => (
        <Image
          key={tile.key}
          source={{ uri: `https://tile.openstreetmap.org/${tile.key}.png` }}
          style={{
            position: 'absolute',
            opacity: t.scheme === 'dark' ? 0.35 : 0.9,
            width: TILE * scale + 0.5,
            height: TILE * scale + 0.5,
            left: origin.x + tile.x * TILE * scale,
            top: origin.y + tile.y * TILE * scale,
          }}
        />
      ))}
      <Text style={styles.attribution}>© OpenStreetMap</Text>
      <Ctx value={project}>
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          {children}
        </View>
      </Ctx>
    </View>
  );
}

export function MapMarker({ coordinate, children, anchor = { x: 0.5, y: 0.5 }, zIndex }: MapMarkerProps) {
  const project = use(Ctx);
  const [box, setBox] = useState({ w: 0, h: 0 });
  if (!project) return null;
  const p = project(coordinate);
  return (
    <View
      pointerEvents="none"
      onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      style={{ position: 'absolute', left: p.x - box.w * anchor.x, top: p.y - box.h * anchor.y, zIndex }}>
      {children}
    </View>
  );
}

export function MapRoute({ points, color, width = 5, dashed, animateIn }: MapRouteProps) {
  const project = use(Ctx);
  const visible = useProgressivePoints(points, animateIn ?? false);
  if (!project || visible.length < 2) return null;
  const d = visible.map((pt, i) => {
    const p = project(pt);
    return `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  });
  return (
    <Svg width={project.w} height={project.h} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Path
        d={d.join(' ')}
        stroke={color}
        strokeWidth={width}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={dashed ? '2 9' : undefined}
        fill="none"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  attribution: { position: 'absolute', right: 6, top: 4, fontSize: 9, color: '#555', backgroundColor: 'rgba(255,255,255,0.7)', paddingHorizontal: 4, borderRadius: 3 },
});
