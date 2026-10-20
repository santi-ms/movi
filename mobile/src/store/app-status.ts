import { create } from 'zustand';

/**
 * Estado de la conexión con la API que ve toda la app: sin conexión, actualización obligatoria y sesión vencida. Lo escriben
 * las capas de red (lib/api.ts y driver/lib/api.ts) y lo muestran el aviso de conexión, la pantalla de actualización y un
 * aviso de sesión vencida. No se guarda en el teléfono: cada vez que se abre la app se vuelve a comprobar.
 */
export type UpdateInfo = { minVersion: string | null; storeUrl: string | null };
export type SessionMode = 'rider' | 'driver';

type AppStatus = {
  offline: boolean;
  update: UpdateInfo | null;
  sessionExpired: SessionMode | null;
  setOffline: (offline: boolean) => void;
  requireUpdate: (info?: Partial<UpdateInfo>) => void;
  clearUpdate: () => void;
  expireSession: (mode: SessionMode) => void;
  ackSessionExpired: () => void;
};

export const useAppStatus = create<AppStatus>((set, get) => ({
  offline: false,
  update: null,
  sessionExpired: null,
  // Solo escribe si cambia: se llama en cada respuesta y no tiene que despertar a toda la app.
  setOffline: (offline) => {
    if (get().offline !== offline) set({ offline });
  },
  requireUpdate: (info) => set((s) => ({ update: { minVersion: info?.minVersion ?? s.update?.minVersion ?? null, storeUrl: info?.storeUrl ?? s.update?.storeUrl ?? null } })),
  clearUpdate: () => {
    if (get().update) set({ update: null });
  },
  expireSession: (mode) => set({ sessionExpired: mode }),
  ackSessionExpired: () => set({ sessionExpired: null }),
}));

let probe: (() => void) | null = null;

/** La capa de conexión registra cómo comprobar de verdad si hay conexión (lib/connection.ts). Sin ella, una falla marca sin conexión de inmediato. */
export const setConnectionProbe = (fn: (() => void) | null) => {
  probe = fn;
};

/** Lo que usan las capas de red: sin importar nada de la app para no crear ciclos. */
export const net = {
  /** La API respondió (aunque sea con un error): hay conexión. */
  reachable: () => useAppStatus.getState().setOffline(false),
  /**
   * Una consulta no pudo hablar con la API (sin señal, tiempo agotado o respuesta ilegible). Una sola consulta colgada no es
   * "sin conexión": se comprueba con una consulta liviana y solo si esa también falla se avisa.
   */
  unreachable: () => (probe ? probe() : useAppStatus.getState().setOffline(true)),
  /** La API respondió 426 `upgrade_required`. */
  upgradeRequired: () => useAppStatus.getState().requireUpdate(),
  /** La sesión guardada ya no sirve (401). */
  sessionExpired: (mode: SessionMode) => useAppStatus.getState().expireSession(mode),
};
