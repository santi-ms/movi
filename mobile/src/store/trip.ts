import { create } from 'zustand';

import type { Quote, RideTypeId, Stop } from '@/lib/types';

/** Lo que el pasajero está armando antes de pedir: origen, destino y cotización. */
type TripDraft = {
  origin: Stop | null;
  destination: Stop | null;
  quote: Quote | null;
  rideType: RideTypeId;
  note: string;
  /** Mientras está activo, el mapa de inicio funciona como selector de punto. */
  picking: 'origin' | 'destination' | null;
  /** Viaje pedido que estamos siguiendo en vivo. */
  rideId: string | null;
  setRideId: (id: string | null) => void;
  setOrigin: (s: Stop | null) => void;
  setDestination: (s: Stop | null) => void;
  setQuote: (q: Quote | null) => void;
  setRideType: (t: RideTypeId) => void;
  setNote: (n: string) => void;
  setPicking: (p: TripDraft['picking']) => void;
  reset: () => void;
};

export const useTrip = create<TripDraft>()((set) => ({
  origin: null,
  destination: null,
  quote: null,
  rideType: 'auto',
  note: '',
  picking: null,
  rideId: null,
  setRideId: (rideId) => set({ rideId }),
  setOrigin: (origin) => set({ origin, quote: null }),
  setDestination: (destination) => set({ destination, quote: null }),
  setQuote: (quote) => set({ quote }),
  setRideType: (rideType) => set({ rideType }),
  setNote: (note) => set({ note }),
  setPicking: (picking) => set({ picking }),
  reset: () => set({ destination: null, quote: null, note: '', picking: null, origin: null }),
}));
