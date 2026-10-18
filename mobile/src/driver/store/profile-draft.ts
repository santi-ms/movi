import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { appStorage } from '@/lib/storage';
import type { ProfileInput } from '@/driver/lib/types';

export const emptyProfile = (): ProfileInput => ({ firstName: '', lastName: '', rideType: 'auto', vehicle: { make: '', model: '', color: '', colorHex: '#9CA3AF', plate: '' } });

export const useProfileDraft = create<{
  hydrated: boolean; accountId: string | null; form: ProfileInput;
  set: (accountId: string, form: ProfileInput) => void; clear: () => void;
}>()(persist((set) => ({
  hydrated: false, accountId: null, form: emptyProfile(),
  set: (accountId, form) => set({ accountId, form }),
  clear: () => set({ accountId: null, form: emptyProfile() }),
}), { name: 'movi-conductor.profile-draft', storage: createJSONStorage(() => appStorage), partialize: ({ accountId, form }) => ({ accountId, form }) }));
useProfileDraft.persist.onFinishHydration(() => useProfileDraft.setState({ hydrated: true }));
if (useProfileDraft.persist.hasHydrated()) useProfileDraft.setState({ hydrated: true });
