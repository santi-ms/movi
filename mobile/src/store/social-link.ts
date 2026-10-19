import { create } from 'zustand';

import type { SocialProfile, SocialProvider } from '@/lib/api';

/**
 * Paso intermedio del ingreso con Google o Apple: la identidad ya está confirmada pero falta verificar el celular.
 * Vive solo en memoria (del lado de la API dura 15 minutos) y el vínculo viaja junto al código de SMS.
 * El nombre que trajo el proveedor se conserva un rato más para completar el registro del conductor.
 */
type Link = { linkToken: string; provider: SocialProvider; profile: SocialProfile };

export const useSocialLink = create<{
  link: Link | null;
  profile: SocialProfile | null;
  set: (link: Link) => void;
  /** Ya se usó el vínculo (o venció): se olvida el token pero queda el nombre. */
  clearLink: () => void;
  /** Devuelve el nombre del proveedor una sola vez. */
  takeProfile: () => SocialProfile | null;
  clear: () => void;
}>((set, get) => ({
  link: null,
  profile: null,
  set: (link) => set({ link, profile: link.profile }),
  clearLink: () => set({ link: null }),
  takeProfile: () => {
    const profile = get().profile;
    set({ profile: null });
    return profile;
  },
  clear: () => set({ link: null, profile: null }),
}));
