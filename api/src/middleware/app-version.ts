import { createMiddleware } from 'hono/factory';

import { env } from '../env.js';
import { ApiError } from '../lib/errors.js';
import { isOlder, parseVersion } from '../lib/app-version.js';

/** Rutas que nunca se bloquean por versión: la configuración que usa la app para avisar, los proveedores y el panel de operación. */
const EXEMPT = ['/v1/app/', '/v1/webhooks/', '/v1/ops/', '/v1/private-documents/'];

/**
 * Actualización obligatoria. Con APP_MIN_VERSION definida, una app que declara (cabecera X-MOVI-App-Version) una versión
 * menor recibe 426 `upgrade_required` en toda la API de las apps. No es una barrera de seguridad: lo manda la propia app y
 * una cabecera ausente o ilegible no se bloquea (las builds anteriores a esta función no la mandan); sirve para sacar de
 * circulación versiones con un defecto conocido. Ver docs/ACTUALIZACION.md.
 */
export const appVersionGate = createMiddleware(async (c, next) => {
  const minimum = env.appMinVersion;
  if (minimum && c.req.method !== 'OPTIONS' && !EXEMPT.some((p) => c.req.path.startsWith(p))) {
    const declared = c.req.header('X-MOVI-App-Version');
    if (parseVersion(declared) && isOlder(declared, minimum)) {
      throw new ApiError(426, 'upgrade_required', 'Hay una versión nueva de MOVI. Actualizá la app para seguir usándola.');
    }
  }
  await next();
});
