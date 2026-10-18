import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import type { RideTypeId } from '@/lib/types';
import { brand } from '@/theme';

/** Ilustraciones laterales de cada tipo de viaje (selector de opciones). */
export function VehicleArt({ type, width = 76, body }: { type: RideTypeId; width?: number; body?: string }) {
  const h = width * 0.58;
  return (
    <Svg width={width} height={h} viewBox="0 0 76 44">
      <Ellipse cx="38" cy="40" rx={type === 'moto' ? 20 : 31} ry="2.6" fill="#000" opacity={0.12} />
      {type === 'moto' && <Moto body={body ?? '#E0402B'} />}
      {type === 'auto' && <Hatch body={body ?? '#F4F5F7'} />}
      {type === 'remis' && <Sedan body={body ?? '#2B2E36'} />}
      {type === 'xl' && <Van body={body ?? '#D9DCE2'} />}
    </Svg>
  );
}

const glass = '#9FB4C8';
const tire = '#16171B';
const rim = '#C9CED6';

function Wheel({ cx, r = 6.2 }: { cx: number; r?: number }) {
  return (
    <G>
      <Circle cx={cx} cy={34} r={r} fill={tire} />
      <Circle cx={cx} cy={34} r={r * 0.48} fill={rim} />
      <Circle cx={cx} cy={34} r={r * 0.16} fill={tire} />
    </G>
  );
}

function Hatch({ body }: { body: string }) {
  return (
    <G>
      <Path d="M8 31.5c0-4.2 1.6-6.9 5.2-8.1l7.4-2.5 7.6-6.6c1.7-1.5 3.9-2.3 6.2-2.3h13.2c2.6 0 5 1.2 6.6 3.2l4.9 6.4 5.4 1.2c3.1.7 5.1 3.4 5.1 6.6v2.1c0 1.3-1 2.3-2.3 2.3H10.3C9 33.8 8 32.8 8 31.5z" fill={body} />
      <Path d="M24.6 21.4l5.6-4.9c1.2-1.1 2.8-1.6 4.4-1.6h4.8v6.5H24.6z" fill={glass} />
      <Path d="M42.1 14.9h6.5c1.8 0 3.4.8 4.5 2.2l3.4 4.3H42.1v-6.5z" fill={glass} />
      <Path d="M8.6 29h59.2" stroke="#000" strokeOpacity={0.08} strokeWidth={1.4} />
      <Rect x="63.6" y="24.6" width="4.6" height="2.6" rx="1.3" fill={brand.yellow} />
      <Rect x="8.6" y="25.4" width="3.4" height="2.4" rx="1.2" fill="#E5484D" />
      <Wheel cx={20} />
      <Wheel cx={57} />
    </G>
  );
}

function Sedan({ body }: { body: string }) {
  return (
    <G>
      <Path d="M5 30.6c0-3.6 2.3-6.5 5.8-7.3l9.4-2 7.4-6c1.6-1.3 3.6-2 5.7-2h11.4c2.4 0 4.6 1 6.2 2.8l5.2 5.6 8.1 1.3c3.3.5 5.8 3.4 5.8 6.8v1.8c0 1.2-1 2.2-2.2 2.2H7.2C6 33.8 5 32.8 5 31.6v-1z" fill={body} />
      <Path d="M23.2 21l5.4-4.4c1.1-.9 2.5-1.4 3.9-1.4H38v6.1H23.2z" fill={glass} />
      <Path d="M40.6 15.2h4.9c1.7 0 3.3.7 4.4 2l3.5 3.8H40.6v-5.8z" fill={glass} />
      <Rect x="30" y="9.4" width="14" height="4.4" rx="1.4" fill={brand.yellow} />
      <Path d="M5.6 28.6h65.6" stroke="#fff" strokeOpacity={0.12} strokeWidth={1.4} />
      <Rect x="66.4" y="24.4" width="4.6" height="2.6" rx="1.3" fill="#FFF3C4" />
      <Wheel cx={18.5} />
      <Wheel cx={58.5} />
    </G>
  );
}

function Van({ body }: { body: string }) {
  return (
    <G>
      <Path d="M6 31.4V15.6C6 12 8.9 9 12.6 9h33.8c2.2 0 4.2 1 5.6 2.7l8.3 10.4 6.3 1.6c2.6.7 4.4 3 4.4 5.7v2.2c0 1.2-1 2.2-2.2 2.2H8.2C7 33.8 6 32.8 6 31.6z" fill={body} />
      <Rect x="10.2" y="12.8" width="9.4" height="8.4" rx="2" fill={glass} />
      <Rect x="22.4" y="12.8" width="10.4" height="8.4" rx="2" fill={glass} />
      <Rect x="35.6" y="12.8" width="9.6" height="8.4" rx="2" fill={glass} />
      <Path d="M48 12.8h1.6c1.4 0 2.6.6 3.5 1.7l4.9 6.7H48v-8.4z" fill={glass} />
      <Path d="M6.4 27.4h64" stroke="#000" strokeOpacity={0.08} strokeWidth={1.4} />
      <Rect x="66" y="25.2" width="4.6" height="2.6" rx="1.3" fill={brand.yellow} />
      <Wheel cx={19} />
      <Wheel cx={57} />
    </G>
  );
}

function Moto({ body }: { body: string }) {
  return (
    <G>
      <Circle cx="20" cy="32" r="7.6" fill="none" stroke={tire} strokeWidth={3.4} />
      <Circle cx="56" cy="32" r="7.6" fill="none" stroke={tire} strokeWidth={3.4} />
      <Circle cx="20" cy="32" r="1.8" fill={rim} />
      <Circle cx="56" cy="32" r="1.8" fill={rim} />
      <Path d="M20 32l9-11h12l5 4h4" stroke="#3A3D45" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M56 32l-6-14h-4" stroke="#3A3D45" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M27.6 19.6c2.2-3.2 6-4.6 9.8-4.6h6.4c1.7 0 3 1.3 3 3v1.4c0 1.4-1.1 2.6-2.6 2.6H29c-1.3 0-2.1-1.4-1.4-2.4z" fill={body} />
      <Path d="M24 17.4c0-1.1.9-2 2-2h7.6c1.1 0 2 .9 2 2s-.9 2-2 2H26c-1.1 0-2-.9-2-2z" fill={tire} />
      <Path d="M44.4 15.6l3.6-3.4" stroke="#3A3D45" strokeWidth={2.4} strokeLinecap="round" />
      <Circle cx="50.4" cy="17.4" r="2.2" fill={brand.yellow} />
    </G>
  );
}

/** Auto visto desde arriba para el mapa (se rota según el rumbo del conductor). */
export function TopDownCar({ color = '#F3F4F6', size = 34, moto = false }: { color?: string; size?: number; moto?: boolean }) {
  if (moto) {
    return (
      <Svg width={size * 0.5} height={size} viewBox="0 0 14 30">
        <Ellipse cx="7" cy="16" rx="6.2" ry="13.5" fill="#000" opacity={0.18} />
        <Rect x="5.2" y="1" width="3.6" height="6.4" rx="1.8" fill={tire} />
        <Rect x="5.2" y="22.6" width="3.6" height="6.4" rx="1.8" fill={tire} />
        <Rect x="3" y="6.4" width="8" height="16.4" rx="4" fill={color} stroke="#000" strokeOpacity={0.25} strokeWidth={0.6} />
        <Rect x="1" y="8" width="12" height="1.8" rx="0.9" fill="#3A3D45" />
        <Circle cx="7" cy="16" r="2.4" fill={tire} />
      </Svg>
    );
  }
  return (
    <Svg width={size * 0.56} height={size} viewBox="0 0 20 36">
      <Rect x="1.2" y="2" width="17.6" height="33" rx="6" fill="#000" opacity={0.18} />
      <Rect x="1.6" y="1" width="16.8" height="33" rx="6" fill={color} stroke="#000" strokeOpacity={0.28} strokeWidth={0.7} />
      <Path d="M4 10.4c1.8-1.3 3.8-1.9 6-1.9s4.2.6 6 1.9l-1.1 4.2H5.1L4 10.4z" fill="#1F2937" opacity={0.86} />
      <Path d="M5.3 26.4h9.4l1 3.2c-1.7.9-3.6 1.4-5.7 1.4s-4-.5-5.7-1.4l1-3.2z" fill="#1F2937" opacity={0.8} />
      <Rect x="5.4" y="15.6" width="9.2" height="9.8" rx="2" fill="#000" opacity={0.07} />
      <Rect x="3" y="1.8" width="3.2" height="1.6" rx="0.8" fill="#FFF7D6" />
      <Rect x="13.8" y="1.8" width="3.2" height="1.6" rx="0.8" fill="#FFF7D6" />
    </Svg>
  );
}
