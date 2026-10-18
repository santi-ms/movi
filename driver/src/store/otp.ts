import { create } from 'zustand';

// El desafío vive solo en memoria: ningún código aparece en URLs o almacenamiento.
export const useOtp = create<{
  phone: string; retryAt: number; devCode?: string;
  set: (phone: string, seconds: number, devCode?: string) => void;
  clear: () => void;
}>((set) => ({
  phone: '', retryAt: 0,
  set: (phone, seconds, devCode) => set({ phone, retryAt: Date.now() + seconds * 1000, devCode: __DEV__ ? devCode : undefined }),
  clear: () => set({ phone: '', retryAt: 0, devCode: undefined }),
}));
