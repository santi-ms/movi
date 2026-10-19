# Acceso de operación — backend preparado

18/10/2026, Codex, R-028: regresión ampliada en movi_test. Deshabilitar cuenta o vencer sesión devuelve 401 en la siguiente solicitud; bajar reviewer a viewer devuelve 403 sin cambiar token. Solicitudes denegadas no agregan auditoría ni cambian el conductor. Los casos se restauran/eliminan dentro de la fixture de consistency; no se habilitó identidad operativa remota ni se creó una consola.

18/10/2026, Codex. Requiere migración 006. Implementación local, sin usuarios operativos ni credenciales creados en producción. No es todavía una consola web ni un flujo de revisión documental (OPS-02/03).

## Identidad y permisos

Las cuentas y sesiones de operación usan tablas propias. Un token de pasajero o conductor devuelve 401 bajo `/v1/ops`. Tokens opacos aleatorios de 256 bits, solo hash SHA-256 en DB; vencimiento, revocación y `disabled_at` se verifican en cada solicitud. No hay alta/login públicos ni un token maestro compartido en variables de entorno.

| Ruta | Permiso | Resultado |
| --- | --- | --- |
| GET /v1/ops/me | Cualquier sesión operativa válida | ID y rol propios |
| POST /v1/ops/logout | Cualquier sesión operativa válida | Revoca su sesión |
| GET /v1/ops/drivers?limit=30 | viewer, reviewer, admin | Hasta 100 fichas, sin teléfonos/documentos; revisión privada excluida |
| PATCH /v1/ops/drivers/:id/status | reviewer, admin | `{status:"approved" o "suspended",reason:string}`; motivo de 10–300 caracteres |
| GET /v1/ops/audit | admin | Últimos 100 eventos con actor, acción, destino, motivo y fecha |

La actualización del estado y su auditoría son una transacción. Se vuelve a comprobar el permiso/sesión bajo bloqueo, además del middleware. Suspender desconecta y libera ofertas; con un viaje activo responde 409 `driver_has_active_ride` para que operación lo atienda antes. No se cancela un viaje ni se aprueba documentación automáticamente. Las cuentas privadas de revisión no se administran por estas rutas.

## Ensayo privado

Desde `api/`, `node --import tsx scripts/run-integration.ts operator viewer` (o reviewer/admin) crea una cuenta de ensayo y una sesión de una hora **solo en movi_test**. Es una acción opcional/manual; no se ejecutó para provisionar un operador persistente en esta entrega. La credencial se escribe exclusivamente en `.env.ops-<rol>.local`, ignorado por Git y sin imprimirla. El comando rechaza sobrescribir ese archivo. No pegar el token en chats, documentos ni argumentos del shell; un cliente de operación debe leerlo privadamente y enviarlo como Bearer. En Windows los permisos efectivos son las ACL de la carpeta; `mode:0600` no reemplaza su revisión.

La suite `consistency` crea sus propias tres cuentas temporales de rol, verifica permisos/auditoría/suspensión/logout y las elimina al terminar. No necesita pedir OTP. Nunca reutilizar estos tokens en la app móvil.

## Antes de uso operativo

Elegir identidad institucional y acceso humano (SSO/MFA), responsables y política de expiración/provisión/rotación. El helper actual rechaza producción deliberadamente; no habilitarlo quitando la guarda. El alta real debe pasar por un proceso privado revisado y registrar quién aprobó el rol. Faltan consola, paginación operativa completa, revisión de documentos, motivos normalizados y procedimientos de incidentes/conciliación. OPS-01 tiene backend verificado; su habilitación humana permanece pendiente.
