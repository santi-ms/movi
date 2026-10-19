import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { secureStorage } from '@/lib/storage';
import type { Account, Driver } from '@/driver/lib/types';

type SessionState = {
  token: string | null;
  account: Account | null;
  driver: Driver | null;
  hydrated: boolean;
  setSession: (token: string, account: Account, driver: Driver | null) => void;
  setProfile: (account: Account, driver: Driver | null) => void;
  signOut: () => void;
};

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      token: null,
      account: null,
      driver: null,
      hydrated: false,
      setSession: (token, account, driver) => set({ token, account, driver }),
      setProfile: (account, driver) => set({ account, driver }),
      signOut: () => set({ token: null, account: null, driver: null }),
    }),
    {
      name: 'movi-conductor.session',
      storage: createJSONStorage(() => secureStorage),
      partialize: (s) => ({ token: s.token, account: s.account, driver: s.driver }),
    },
  ),
);

// Marca de "listo" tanto si el almacenamiento es asíncrono (iOS) como sincrónico (web).
useSession.persist.onFinishHydration(() => useSession.setState({ hydrated: true }));
if (useSession.persist.hasHydrated()) useSession.setState({ hydrated: true });

/** Adónde tiene que ir el conductor según el estado de su cuenta. */
export function homeFor(s: Pick<SessionState, 'token' | 'account' | 'driver'>) {
  if (!s.token || !s.account) return '/auth/methods?mode=driver' as const;
  if (!s.driver) return '/driver/signup' as const;
  if (s.account.status !== 'approved') return '/driver/pending' as const;
  return '/driver/home' as const;
}
