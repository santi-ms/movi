import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { parseVersion } from '@/lib/app-version';

/** Versión visible de la app (la de App Store), por ejemplo "1.0.0". */
export const appVersion = Constants.expoConfig?.version ?? '0.0.0';

/**
 * Cabeceras que la API usa para exigir una versión mínima (docs/ACTUALIZACION.md). Si la versión no se puede leer no se manda
 * nada: así una app sin versión nunca queda bloqueada por error.
 */
export const appHeaders: Record<string, string> = parseVersion(appVersion)
  ? { 'X-MOVI-App-Version': appVersion, 'X-MOVI-Platform': Platform.OS }
  : {};
