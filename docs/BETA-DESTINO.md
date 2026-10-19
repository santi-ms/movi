# Primera beta aislada — destino propuesto, B-026

19/10/2026, Codex, R-037. **Propuesta pendiente de las dos aprobaciones explícitas de Santino. No hay recursos creados ni URL de demo.** Autorizar trabajar en la beta no reemplaza aprobar el nombre y destino de cada recurso, según el pedido de Santino y B-026.

| Recurso | Nombre y destino propuestos | Estado |
| --- | --- | --- |
| Proyecto Vercel | `movi-demo`, equipo KodoLab (`team_7VtfururIjQqkPTafJarlUlk`), raíz `api`, ejecución São Paulo `gru1` | Aprobación solicitada; no creado |
| Proyecto/base Neon | Proyecto independiente `movi-demo`, organización actual de Santino (`org-muddy-dawn-55621992`), AWS São Paulo `aws-sa-east-1`, PostgreSQL 17, rama inicial `main`, base vacía `movi_demo`, rol propio `movi_demo_owner` y cómputo mínimo del entorno | Aprobación solicitada; no creados |

El alta de Neon puede crear proyecto, rama, base, rol y endpoint iniciales en una misma operación; se solicitan expresamente como conjunto en ese destino. No copiar datos de `movi` ni conectar a `movi_test`. No modificar los proyectos Vercel `movi`/`movi-site`, su integración Git, variables, dominios o despliegues como efecto de preparar el demo. Sin contratación ni subida de plan por inferencia.

## Preflight realizado

- Árbol Git limpio al comenzar; referencia inspeccionada `69b06f8`, posterior al ingreso social de R-036. El commit definitivo dependerá de las correcciones y verificaciones posteriores, no se declara desplegado.
- Conector de Vercel confirma los proyectos del equipo; `movi-demo` no aparece. Neon no encuentra proyecto con ese nombre. El proyecto operativo existente está en `aws-sa-east-1`; no se modifica.
- CLI Vercel 54.12.2 instalada. `vercel whoami` devuelve token inválido al comprobar la sesión; el conector funciona para lectura. Tras aprobar destino se comprobará si el conector permite el alta; si no, la CLI necesita reautenticación humana. No copiar tokens a argumentos/documentos ni tratar una sesión expirada como autorización.
- `api/vercel.json` mantiene `regions: ["gru1"]`. La región efectiva se comprobará en el despliegue, no solo leyendo el archivo.
- Migraciones requeridas: **001–008**, incluida `008_auth_identities.sql`. No usar el listado anterior 001–007 de la guía como plan completo de esta beta.

## Ejecución después de aprobar recursos

1. Crear solo los nombres/destinos aprobados y registrar IDs reales, host/base/rol, región y política de despliegue. Si un nombre no está disponible o el destino cambia, volver a pedir la aprobación correspondiente antes de crearlo.
2. Manifiesto del destino específico y credenciales nuevas en archivo ignorado. Adaptar el provisionador privado para ese manifiesto sin retirar las guardas de los runners de QA. No reutilizar las credenciales de `.env.review.local` o las de producción.
3. Aplicar 001–008 sobre la base vacía, validar esquema/ledger/checksums y cargar únicamente semillas sintéticas. Configurar las variables de ACCESO-TESTERS con host exacto, secretos propios y acceso privado; no incluir secretos en Git ni en documentos.
4. Publicar un commit concreto en el proyecto demo y comprobar URL HTTPS accesible por la app, región efectiva gru1, salud, allowlist, ingreso a ambos modos, viaje de revisión, efectivo, propina y ganancias. Registrar las pruebas realmente realizadas y limpiar solo las fixtures de ensayo, conservando las cuentas privadas destinadas a revisión.
5. En ese demo: `GOOGLE_CLIENT_IDS` ausente, `APPLE_CLIENT_IDS` presente pero vacío, `SOCIAL_TEST_KEY_B64` ausente. Verificar `/v1/auth/providers` con ambos false; Apple no se desactiva por omitir la variable, porque tiene audiencia por defecto.
6. Después del demo: revisar R-036/B-025, corregir hallazgos con pruebas y actualizar inventario técnico/App Privacy para proveedor/subject/correo verificado. Sin SMS, Mercado Pago ni cambios de textos legales.
7. Responder B-026 con URL real, commit desplegado, proyecto/rama/base usados y evidencia. Claude configura el build de beta; Codex no cambia mobile/, codemagic.yaml ni IOS.md. No hacer push a main: redespliega API y sitio operativos.

Este documento no declara aprobada la creación, un flujo probado ni un despliegue listo. Las solicitudes de aprobación están pendientes; no hay URL HTTPS que entregar aún.
