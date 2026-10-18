import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { appStorage } from '@/lib/storage';

export type NavApp = 'google' | 'waze';

type PrefsState = {
  hydrated: boolean;
  seenWelcome: boolean;
  /** Ya le explicamos por qué pedimos la ubicación "Siempre". */
  askedBackground: boolean;
  appearance: 'system' | 'light' | 'dark';
  navApp: NavApp;
  /** Sonido al entrar un pedido. */
  offerSound: boolean;
  markWelcomeSeen: () => void;
  markBackgroundAsked: () => void;
  setAppearance: (a: PrefsState['appearance']) => void;
  setNavApp: (app: NavApp) => void;
  setOfferSound: (on: boolean) => void;
};

export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      hydrated: false,
      seenWelcome: false,
      askedBackground: false,
      appearance: 'system',
      navApp: 'google',
      offerSound: true,
      markWelcomeSeen: () => set({ seenWelcome: true }),
      markBackgroundAsked: () => set({ askedBackground: true }),
      setAppearance: (appearance) => set({ appearance }),
      setNavApp: (navApp) => set({ navApp }),
      setOfferSound: (offerSound) => set({ offerSound }),
    }),
    {
      name: 'movi-conductor.prefs',
      storage: createJSONStorage(() => appStorage),
      partialize: ({ hydrated: _h, ...rest }) => rest,
    },
  ),
);

usePrefs.persist.onFinishHydration(() => usePrefs.setState({ hydrated: true }));
if (usePrefs.persist.hasHydrated()) usePrefs.setState({ hydrated: true });
