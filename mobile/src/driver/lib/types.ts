// Contratos de la API de MOVI para conductores (ver /api/src/routes/driver.ts).

export type LatLng = { lat: number; lng: number };

export type Stop = LatLng & { title: string; address?: string | null };

export type RideTypeId = 'moto' | 'auto' | 'remis' | 'xl';

export type PaymentMethod = 'cash' | 'mercadopago';

export type AccountStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

/** Motivo con el que operación decidió sobre la cuenta (códigos cerrados de la API). */
export type ReviewDecision = { code: string; text: string | null; at: string | null };

/** `demo`: solo en el entorno demo y para la cuenta de revisión (pedido y ubicación simulados). */
export type Account = { id: string; phone: string | null; status: AccountStatus; createdAt: string; demo?: boolean; reviewDecision?: ReviewDecision };

export type DocumentKind = 'identity' | 'license' | 'vehicle' | 'insurance';

/** Documento ya cargado: la API devuelve solo metadatos, nunca el contenido ni dónde se guarda. */
export type DriverDocument = { id: string; kind: DocumentKind; mime: string; size_bytes: number; created_at: string };

export type Vehicle = { make: string; model: string; color: string; colorHex: string; plate: string };

export type Driver = {
  id: string;
  firstName: string;
  lastName: string;
  /** Celular de contacto (el de la cuenta o el que dejó al registrarse sin celular verificado). */
  contactPhone?: string | null;
  rating: number;
  tripsCount: number;
  rideType: RideTypeId;
  cityId: string | null;
  vehicle: Vehicle;
};

export type ProfileInput = {
  firstName: string;
  lastName: string;
  rideType: RideTypeId;
  vehicle: { make: string; model: string; color: string; colorHex: string; plate: string };
  lat?: number;
  lng?: number;
  /** Solo si la cuenta no tiene un celular verificado: para que lo llamen al revisar la cuenta. */
  phone?: string;
};

export type RideStatus = 'searching' | 'accepted' | 'arrived' | 'in_progress' | 'completed' | 'canceled' | 'no_drivers';

export type Offer = {
  rideId: string;
  rideType: RideTypeId;
  rideTypeName: string;
  origin: Stop;
  destination: Stop;
  distanceM: number;
  durationS: number;
  polyline: string;
  price: number;
  currency: string;
  paymentMethod: PaymentMethod;
  note: string | null;
  rider: { firstName: string; rating: number };
  pickupDistanceM: number;
  pickupEtaS: number;
  expiresAt: string;
  ttlS: number;
  serverTime: string;
};

export type DriverRide = {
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
  approachDistanceM: number | null;
  approachDurationS: number | null;
  price: number;
  tip: number;
  currency: string;
  paymentMethod: PaymentMethod;
  paymentStatus: 'pending' | 'paid' | 'failed';
  note: string | null;
  rider: { firstName: string; lastInitial: string; rating: number; phone: string | null };
  etaS: number | null;
  progress: number | null;
  pinAttemptsLeft: number;
  acceptedAt: string | null;
  arrivedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  canceledAt: string | null;
  canceledBy: string | null;
  cancelReason: string | null;
  paidAt: string | null;
  rating: number | null;
  serverTime: string;
};

export type DriverState = {
  online: boolean;
  onlineSince: string | null;
  location: (LatLng & { heading: number; at: string | null }) | null;
  ride: DriverRide | null;
  offer: Offer | null;
  toCollect: DriverRide | null;
  serverTime: string;
};

export type Fix = LatLng & { heading?: number | null; speed?: number | null; accuracy?: number | null };

export type EarningsRide = {
  id: string;
  originTitle: string;
  destinationTitle: string;
  fare: number;
  tip: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: string;
  distanceM: number;
  durationS: number;
  completedAt: string;
  rating: number | null;
};

export type Earnings = {
  date: string;
  totals: {
    total: number;
    fares: number;
    tips: number;
    /** Importe cobrado y confirmado (efectivo o Mercado Pago). Solo en las versiones nuevas de la API. */
    collected?: number;
    /** Declarado y todavía sin confirmar, por ejemplo una propina cargada después del cobro. */
    outstanding?: number;
    cash: number;
    mercadopago: number;
    trips: number;
    distanceM: number;
    durationS: number;
  };
  rides: EarningsRide[];
};

export type ChatMessage = { id: string; sender: 'rider' | 'driver' | 'system'; body: string; createdAt: string };

/** Conexión de la cuenta de Mercado Pago del conductor (nunca incluye tokens). */
export type MpStatus = { configured: boolean; connected: boolean; connectedAt: string | null; account: string | null };

/** Pasajero que el conductor bloqueó: solo el nombre de pila. */
export type BlockedRider = { id: string; createdAt: string; rider: { firstName: string } };

export type HistoryRide = {
  id: string; status: 'completed' | 'canceled'; originTitle: string; destinationTitle: string;
  fare: number; tip: number; paymentMethod: PaymentMethod; paymentStatus: string;
  requestedAt: string; completedAt: string | null; canceledAt: string | null;
};
export type HistoryPage = { rides: HistoryRide[]; nextCursor: string | null };

/** Lo usan los componentes de mapa compartidos con la app de pasajero. */
export type NearbyCar = LatLng & { id: string; rideType: RideTypeId; heading: number };
