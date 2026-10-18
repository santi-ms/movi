import { create } from 'zustand';

/** Cuántos mensajes del conductor ya vio el pasajero, por viaje (para el globito). */
export const useChatSeen = create<{ seen: Record<string, number>; markSeen: (rideId: string, count: number) => void }>((set) => ({
  seen: {},
  markSeen: (rideId, count) => set((s) => ({ seen: { ...s.seen, [rideId]: count } })),
}));
