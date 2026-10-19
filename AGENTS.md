# MOVI — instrucciones compartidas para agentes

## Objetivo y contexto

Santino desarrolla MOVI con Codex y Claude Code: una plataforma de transporte profesional con **una sola app** (modo pasajero y modo conductor) y operación interna. Primero iOS/App Store; después Android/Play Store. La API se aloja en Vercel, en São Paulo (`gru1`), y los datos en Neon. Mantener estas decisiones salvo que Santino las cambie.

## Leer al comenzar

1. `docs/ESTADO.md`: hechos, evidencias, pendientes y diferencias entre local y desplegado.
2. `docs/PLAN.md`: etapas, dependencias y criterios de aceptación.
3. `docs/TAREAS.md`: elegir la próxima tarea disponible y registrar su estado.
4. `docs/CALIDAD.md`: contrato de UX/UI y matriz de pruebas.
5. `docs/COORDINACION.md`: convivencia entre agentes y entrega de contexto.
6. `docs/REPARTO.md` y `docs/BUZON.md`: quién es dueño de cada área, cómo se avisan los cambios que afectan al otro agente y cómo se prueba sin pisarse. Leer el buzón al empezar y antes de commitear.

Leer también las instrucciones más específicas del directorio que se vaya a modificar. `mobile/AGENTS.md` aplica a la app, en sus dos modos. Consultar documentación vigente y versionada antes de usar APIs de Expo/React Native o servicios externos. No actualizar dependencias por memoria.

## Autonomía

Santino pidió trabajar por etapas grandes y recibir al cerrar cada una el resultado, las verificaciones y la etapa siguiente. No pedir aprobación por detalles rutinarios ni detenerse al terminar cada subtarea. Mantener actualizaciones de avance breves durante trabajos largos.

- Ejecutar las tareas técnicas autorizadas hasta terminarlas: inspección, implementación, documentación, verificaciones pertinentes y correcciones. No pedir a Santino que haga trabajo técnico que el agente puede realizar.
- Resolver detalles reversibles de implementación y diseño respetando el producto existente. Documentar las suposiciones; avanzar en tareas independientes si falta una decisión.
- Pedir únicamente información o autorización realmente necesaria: identidad/cuentas, autenticación humana, compras, decisiones comerciales o legales sin respuesta, acciones destructivas y compromisos externos fuera del alcance autorizado. Conservar autorizaciones anteriores.
- No contratar servicios, realizar cobros reales ni inventar aprobaciones de conductores, datos legales o resultados de pruebas.
- No prometer paridad total con Uber/DiDi ni aprobación de tiendas. Convertir el objetivo de calidad en criterios verificables.

## Cambios y colaboración

- Inspeccionar `git status` y el diff antes de editar. Cambios locales de otro agente se preservan; no resetear, descartar, reformatear masivamente ni incluirlos en un commit ajeno.
- Una tarea activa por grupo de archivos compartidos. Registrar responsable y alcance antes de trabajar; coordinar si existe solapamiento. No iniciar otros agentes automáticamente.
- Commits enfocados; preparar archivos explícitamente, nunca `git add .` sobre un árbol con trabajo ajeno. No publicar una rama con cambios ajenos accidentalmente.
- Mantener Expo Router, TypeScript, Hono y el diseño existente; no reescribir el stack sin necesidad demostrada.
- MOVI es una sola app (`mobile/`, bundle `ar.movi.app`). El modo pasajero vive en `src/app` y el modo conductor en `src/app/driver` (rutas `/driver/...`) y `src/driver` (sesión, API, seguimiento y pantallas propias). Los dos modos comparten tema, componentes y mapa, pero **sesiones y consultas separadas**: las claves de React Query del conductor empiezan con `'driver'`. Ya no existen la carpeta `driver/` ni `sync-design` (D-010).

## Datos y despliegue

- No mostrar ni versionar secretos, códigos de revisión, tokens o datos personales. Los documentos registran nombres de variables y referencias, nunca valores secretos.
- Identificar explícitamente entorno y base antes de ejecutar scripts que escriben. `smoke` y `smoke:driver` crean y eliminan datos; no son comprobaciones inocuas de salud.
- Probar migraciones en una base/rama de prueba. No editar migraciones ya aplicadas sin investigar su estado; usar nuevas migraciones cuando corresponda.
- No usar la API pública actual como entorno de pruebas destructivas. Tiene datos y modo demo; no equivale a un entorno aislado.
- Conservar `gru1` y verificar la región del despliegue efectivo. Diferenciar región de build de región de ejecución.

## Documentar siempre

Cada tarea funcional termina con actualización de `docs/TAREAS.md`, un registro en `docs/REGISTRO.md` y, si cambió el estado del producto, `docs/ESTADO.md`. Decisiones técnicas relevantes se agregan a `docs/DECISIONES.md`. Actualizar contrato/documentación junto con endpoints, variables y comandos que cambien.

Una tarea solo está terminada con evidencia: qué se cambió, qué se verificó, resultado, entorno y limitaciones. Un typecheck no prueba navegación, UX ni funcionamiento nativo. Si una prueba no se pudo ejecutar, dejarla pendiente explícitamente y no marcar como verificado el flujo afectado.

Para código, correr las comprobaciones relevantes: API `npm run typecheck`; apps `tsc --noEmit` y `npm run lint`, además de pruebas del comportamiento cuando corresponde. Para cambios solo de documentación, verificar enlaces locales, consistencia y diff; no ejecutar pruebas contra la base.
