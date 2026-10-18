import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { appStorage } from '@/lib/storage';
import type { PaymentMethod, Stop } from '@/lib/types';

type PrefsState = {
  hydrated: boolean;
  seenWelcome: boolean;
  askedLocation: boolean;
  /** Con qué cara se abre la app: pedir viajes o manejar. */
  mode: 'rider' | 'driver';
  appearance: 'system' | 'light' | 'dark';
  paymentMethod: PaymentMethod;
  recents: Stop[];
  markWelcomeSeen: () => void;
  markLocationAsked: () => void;
  setMode: (mode: PrefsState['mode']) => void;
  setAppearance: (a: PrefsState['appearance']) => void;
  setPaymentMethod: (m: PaymentMethod) => void;
  addRecent: (stop: Stop) => void;
  clearRecents: () => void;
};

const sameSpot = (a: Stop, b: Stop) => Math.abs(a.lat - b.lat) < 0.0004 && Math.abs(a.lng - b.lng) < 0.0004;

export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      hydrated: false,
      seenWelcome: false,
      askedLocation: false,
      mode: 'rider',
      appearance: 'system',
      paymentMethod: 'cash',
      recents: [],
      markWelcomeSeen: () => set({ seenWelcome: true }),
      markLocationAsked: () => set({ askedLocation: true }),
      setMode: (mode) => set({ mode }),
      setAppearance: (appearance) => set({ appearance }),
      setPaymentMethod: (paymentMethod) => set({ paymentMethod }),
      addRecent: (stop) =>
        set((s) => ({ recents: [stop, ...s.recents.filter((r) => !sameSpot(r, stop))].slice(0, 8) })),
      clearRecents: () => set({ recents: [] }),
    }),
    {
      name: 'movi.prefs',
      storage: createJSONStorage(() => appStorage),
      partialize: ({ hydrated: _h, ...rest }) => rest,
    },
  ),
);

usePrefs.persist.onFinishHydration(() => usePrefs.setState({ hydrated: true }));
if (usePrefs.persist.hasHydrated()) usePrefs.setState({ hydrated: true });
