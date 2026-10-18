// Estilo de Google Maps (Android, y iOS si se activa Google): limpio, sin comercios
// que distraigan, con calles legibles. Apple Maps usa su estilo nativo claro/oscuro.

export const lightMapStyle = [
  { elementType: 'geometry', stylers: [{ color: '#F5F5F3' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#6B6E78' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#FFFFFF' }] },
  { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi', elementType: 'labels.icon', stylers: [{ saturation: -100 }, { lightness: 20 }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#E3F0DF' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#FFFFFF' }] },
  { featureType: 'road.arterial', elementType: 'geometry', stylers: [{ color: '#FFFFFF' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#FFE89A' }] },
  { featureType: 'road.highway', elementType: 'geometry.stroke', stylers: [{ color: '#F2D46B' }] },
  { featureType: 'road', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#CFE3F3' }] },
];

export const darkMapStyle = [
  { elementType: 'geometry', stylers: [{ color: '#15161B' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8C8F9A' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#15161B' }] },
  { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi', elementType: 'labels.icon', stylers: [{ saturation: -100 }, { lightness: -40 }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#18241C' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2A2B33' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#4A3F14' }] },
  { featureType: 'road', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0E1A26' }] },
];
