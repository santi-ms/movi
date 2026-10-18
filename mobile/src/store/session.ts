import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { secureStorage } from '@/lib/storage';
import type { User } from '@/lib/types';

type SessionState = {
  token: string | null;
  user: User | null;
  hydrated: boolean;
  setSession: (token: string, user: User) => void;
  setUser: (user: User) => void;
  signOut: () => void;
};

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      hydrated: false,
      setSession: (token, user) => set({ token, user }),
      setUser: (user) => set({ user }),
      signOut: () => set({ token: null, user: null }),
    }),
    {
      name: 'movi.session',
      storage: createJSONStorage(() => secureStorage),
      partialize: (s) => ({ token: s.token, user: s.user }),
    },
  ),
);

// Marca de "listo" tanto si el almacenamiento es asíncrono (iOS) como sincrónico (web).
useSession.persist.onFinishHydration(() => useSession.setState({ hydrated: true }));
if (useSession.persist.hasHydrated()) useSession.setState({ hydrated: true });
