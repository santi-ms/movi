// Contratos de la API de MOVI (ver /api/src).

export type LatLng = { lat: number; lng: number };

export type Stop = LatLng & { title: string; address?: string | null };

export type User = {
  id: string;
  /** Vacío si entró con Google o Apple y todavía no cargó un celular. */
  phone: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  rating: number;
  createdAt: string;
};

export type Place = {
  id: string;
  title: string;
  subtitle: string;
  lat?: number;
  lng?: number;
  distanceM?: number;
};

export type SavedPlace = {
  id: string;
  kind: 'home' | 'work' | 'other';
  label: string;
  address: string;
  lat: number;
  lng: number;
};

export type City = { id: string; name: string; province: string; covered: boolean };

export type RideTypeId = 'moto' | 'auto' | 'remis' | 'xl';

export type PaymentMethod = 'cash' | 'mercadopago';

export type RideOption = {
  rideType: RideTypeId;
  name: string;
  tagline: string;
  seats: number;
  price: number;
  /** null = sin conductores cerca para estimar la llegada. */
  pickupEtaMin: number | null;
};

export type Quote = {
  id: string;
  expiresAt: string;
  city: City;
  distanceM: number;
  durationS: number;
  polyline: string;
  routeSource: 'google' | 'osrm' | 'estimate';
  currency: string;
  options: RideOption[];
};

export type RideStatus = 'searching' | 'accepted' | 'arrived' | 'in_progress' | 'completed' | 'canceled' | 'no_drivers';

export type Driver = {
  id: string;
  firstName: string;
  lastName: string;
  rating: number;
  tripsCount: number;
  vehicle: { make: string; model: string; color: string; colorHex: string; plate: string };
};

export type Ride = {
  id: string;
  status: RideStatus;
  rideType: RideTypeId;
  rideTypeName: string;
  origin: Stop;
  destination: Stop;
  distanceM: number;
  durationS: number;
  polyline: string;
  approachPolyline: string | null;
  priceEstimate: number;
  finalPrice: number | null;
  tip: number;
  currency: string;
  paymentMethod: PaymentMethod;
  paymentStatus: 'pending' | 'paid' | 'failed';
  note: string | null;
  pin: string | null;
  driver: Driver | null;
  driverLocation: (LatLng & { heading: number }) | null;
  etaS: number | null;
  progress: number | null;
  requestedAt: string;
  acceptedAt: string | null;
  arrivedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  canceledAt: string | null;
  canceledBy: string | null;
  cancelReason: string | null;
  rating: number | null;
  ratingTags: string[];
  ratingComment: string | null;
  serverTime: string;
};

export type RideSummary = {
  id: string;
  status: RideStatus;
  rideType: RideTypeId;
  rideTypeName: string;
  originTitle: string;
  destinationTitle: string;
  destinationAddress: string | null;
  price: number;
  currency: string;
  paymentMethod: PaymentMethod;
  requestedAt: string;
  completedAt: string | null;
  distanceM: number;
  durationS: number;
  polyline: string;
  rating: number | null;
  driverFirstName: string | null;
  vehicle: string | null;
};

export type ChatMessage = { id: string; sender: 'rider' | 'driver' | 'system'; body: string; createdAt: string };

export type NearbyCar = LatLng & { id: string; rideType: RideTypeId; heading: number };

/** Conductor que el pasajero bloqueó: solo lo necesario para reconocerlo. */
export type BlockedDriver = { id: string; createdAt: string; driver: { firstName: string; vehicle: { make: string; model: string; plate: string } } };
