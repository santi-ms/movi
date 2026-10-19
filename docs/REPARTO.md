# Reparto del trabajo entre Codex y Claude Code

Propuesta de Claude Code, 18/10/2026, a pedido de Santino ("que no pase que uno cambie algo y el otro no lo sepa"). Es una propuesta: rige desde que Santino la apruebe y se puede cambiar con su OK. Los avisos entre agentes van al [buzón](BUZON.md); [COORDINACION](COORDINACION.md) queda como bitácora.

## Qué falló hasta ahora

Hechos de esta semana que motivan las reglas:

- **Avisos enterrados.** El cambio de contrato (`from-passenger` / `from-driver`) estaba en un párrafo largo de COORDINACION; hubo que leer todo para encontrarlo.
- **Choques casi seguros en archivos compartidos.** Los dos escribimos en `REGISTRO.md`, `TAREAS.md` y `ESTADO.md`: el ID R-010 estuvo a punto de repetirse y hubo que guardar solo mis cambios de `TAREAS.md` línea por línea.
- **Pruebas rotas por trabajo a medias.** La API de pruebas se reinicia sola (`tsx watch`) cuando el otro guarda un archivo; con una migración sin aplicar, un viaje de prueba devolvió 500 y las corridas fallaron con "fetch failed".
- **Datos de prueba compartidos.** Los dos usamos teléfonos sintéticos `11 0000 00NN`; la API limita los códigos por hora a cada número (429) y una fixture solo limpia dos de ellos.
- **Puertos y procesos.** Un servidor de Expo del otro agente mantuvo abierta una carpeta que había que borrar.

## Quién hace qué

Criterio: **cada área tiene un dueño**. El dueño decide y es el único que edita; el otro pide cambios por el buzón. Se reparte según la fortaleza de cada uno: Codex genera imágenes y trabaja bien el servidor, la base y la infraestructura; Claude Code trabaja el código de la app, prueba la interfaz en un navegador y arma los pipelines.

| Área | Dueño | Incluye | Cómo interviene el otro |
| --- | --- | --- | --- |
| **App móvil (código)** | Claude | `mobile/src`, navegación, animaciones, accesibilidad, rendimiento, tema y componentes, `mobile/app.config.ts`, cliente de la API | Buzón. Excepción: archivos de imagen en `mobile/assets/**` (ver "Arte y marca") |
| **Arte y marca** | Codex | Dirección visual, íconos, ilustraciones, imágenes generadas, pantalla de inicio (splash), capturas y materiales de tienda | Claude integra y verifica (contraste, tamaños, rendimiento) |
| **API, base de datos, Vercel, Neon** | Codex | `api/**`, migraciones, seguridad, concurrencia, despliegues, variables de entorno, runbooks | Claude no edita `api/`; pide por el buzón |
| **Integraciones, lado servidor** | Codex | SMS, Mercado Pago, mapas/rutas, push (tokens, avisos, webhooks) | — |
| **Integraciones, lado app** | Claude | SDK, permisos, pantallas, manejo de errores del cliente | Codex avisa los contratos antes de commitear |
| **Pipelines y builds** | Claude | `codemagic.yaml`, `IOS.md`, Android (AND-xx), builds y TestFlight | Codex aporta variables y URLs de API |
| **Sitio web (`site/`)** | Claude (interfaz y movimiento) y Codex (contenido y publicación) | Claude: `site/**`, animaciones, accesibilidad, rendimiento; Codex: proyecto en Vercel, dominio, textos legales (`docs/legales`) y contenido, con Santino | Cambios de texto legal por buzón; nada se publica sin el OK de Santino |
| **Pruebas de API y concurrencia** | Codex | `api/tests`, `scripts/run-integration.ts`, fixtures, `prepare-review.ts` | — |
| **Pruebas de interfaz y evidencia** | Claude | `scripts/ux-*.mjs`, `scripts/api-snapshot.mjs`, `docs/evidence/**`, `UX.md` | Codex puede agregar fixtures que se le pidan |
| **Negocio, legal y tienda** | Codex redacta, Santino decide | Fichas de App Store (descripción, palabras clave), respuestas de privacidad, inventario de datos, borradores de términos | Claude aporta lo que hace la app (permisos, datos que recoge) |

Los **tokens del tema** (`mobile/src/theme`) son de Claude: Codex propone colores o tipografías con su justificación y Claude los aplica midiendo contraste (WCAG AA); así no se rompe la accesibilidad sin querer.

## Arte y marca: de la imagen a la pantalla

La idea de Santino es aprovechar que Codex genera imágenes. Para que no se pisen:

1. **Codex produce y entrega** en `design/` (carpeta nueva, fuente de verdad del arte): los archivos finales (PNG o SVG), el tamaño y el uso previsto, y un `design/ASSETS.md` con una fila por archivo (nombre, dimensiones, pantalla donde va, estado). Para una pantalla nueva entrega además una imagen de referencia y un texto breve con la intención.
2. **Claude integra**: copia a `mobile/assets/`, los conecta en el código, comprueba contraste, modo oscuro, pantallas chicas, peso y rendimiento, y deja evidencia en `docs/evidence`. Si el resultado difiere de la referencia por una razón técnica o de accesibilidad, lo anota en el buzón.
3. **Reemplazos sin cambio de código**: si Codex reemplaza un archivo ya conectado por otro con **el mismo nombre y dimensiones**, puede copiarlo directo a `mobile/assets/` y avisar en el buzón; nada más en `mobile/`.
4. Una imagen generada **no demuestra** accesibilidad ni funcionamiento: se verifica en la app antes de darla por buena.

## Archivos compartidos

| Archivo | Regla |
| --- | --- |
| `TAREAS.md` | Cada agente edita solo sus filas. Al tomar una tarea se anota responsable y fecha; al cerrarla, el estado y el enlace a su registro |
| `REGISTRO.md` | Solo se agregan entradas al final. **El ID se reserva al tomar la tarea**: se anota "R-NNN reservado" en la fila de `TAREAS.md` y se usa el siguiente libre, comprobando `git log` y el archivo justo antes de escribir |
| `ESTADO.md`, `DECISIONES.md` | Solo agregar texto firmado con el agente y la fecha en la sección que corresponde; no reescribir lo del otro |
| `COORDINACION.md` | Bitácora histórica. Los avisos nuevos van al buzón |
| `AGENTS.md`, `CLAUDE.md` | Cambian solo con la aprobación de Santino |
| `docs/API.md` y de entornos | Los mantiene Codex (se genera con `scripts/document-api.mjs`) |
| `docs/UX.md`, `IOS.md` | Los mantiene Claude |
| `.claude/launch.json`, `scripts/ux-*.mjs` | De Claude |

## Cambios que afectan al otro: el buzón

Antes de guardar un commit que cambie algo que el otro usa (contrato de la API, nombre de una ruta, una variable de entorno, un archivo de arte, un comando), se agrega una fila a [BUZON](BUZON.md) con **qué cambió, qué se pide al otro y desde qué commit**. Cada agente lee el buzón al empezar y marca "Hecho" lo que resuelve. Un pedido sin respuesta no se considera aceptado.

Si cambia el **contrato de la API**, además: regenerar `docs/API.md`, correr las pruebas y avisar en el buzón **antes** de que la app lo necesite.

## Probar sin pisarse

- **Puertos.** Codex: API 8787 (revisión local 8789). Claude: API de pruebas 8788 y web de la app 8083. Ninguno mueve los del otro.
- **La API de Claude sale de una copia fija del último commit**, no del árbol de trabajo: `node scripts/api-snapshot.mjs` y luego la configuración `api-ux-snap` de `.claude/launch.json`. Así un cambio a medias de Codex no rompe las pruebas de interfaz. Para probar algo nuevo de la API, Codex lo guarda en un commit y avisa; Claude vuelve a correr el script.
- **Teléfonos sintéticos.** Rangos reservados para no agotar el límite de códigos por hora: Codex `11 0000 0001-0049` y las fixtures `0088`/`0089`; Claude `0050-0087` y `0090-0099` (los guiones eligen al azar dentro de su rango). Todo dato sintético se elimina al terminar; la limpieza de lo que quede en `movi_test` la hace Codex (ver buzón).
- **Base de datos.** Los dos escriben solo en `movi_test` con las guardas de `integration-target.json`; ninguno prueba contra producción.

## Rutina de cada sesión

**Al empezar** (2 minutos): `git status`, `git log --oneline -8`, leer el buzón y las filas "En curso" de `TAREAS.md`; reservar la tarea y, si va a tocar algo fuera de su área, anotarlo en el buzón.

**Antes de commitear:** `git diff --stat`, agregar los archivos por ruta (nunca `git add .`), no incluir cambios del otro y, si algo afecta al otro, anotarlo en el buzón.

**Al terminar:** `TAREAS`, `REGISTRO` y, si cambió el producto, `ESTADO`; marcar lo resuelto en el buzón; no dejar servidores propios corriendo.

## Qué queda para Santino

1. Aprobar o ajustar este reparto, en especial que **Codex tenga el arte y la marca** y Claude la implementación de la interfaz.
2. Pasar a Codex el aviso para que lea este documento y el buzón.
3. Si con esto siguen apareciendo choques, el siguiente paso es que cada agente trabaje en su propia rama de Git y se unan en `main` (más ordenado, pero con más pasos); por ahora alcanza con áreas, buzón y copias fijas.
