# Estándar de producto y verificación

## UX/UI profesional

Mantener identidad MOVI y componentes existentes. Ambas apps son parte del mismo producto, con jerarquías adaptadas a pasajero y conductor. Antes de rediseñar, inventariar pantallas/estados y capturar referencia. Una evaluación visual no se aprueba solo leyendo TSX.

- **Acción principal clara por etapa:** pedir, aceptar, llegar, iniciar, finalizar o pagar. Acciones destructivas/financieras explican el efecto y evitan toques accidentales.
- **Precio/cobro comprensibles:** moneda, total y desglose; distinguir estimación, precio cerrado, propina, deuda y pago confirmado. No esconder cambios de importe.
- **Encuentro fácil:** origen/destino legibles, pin corregible, identidad/vehículo/patente claros, ETA y encuentro visibles, contacto contextual.
- **Estado verdadero:** no mostrar simulación como oferta real fuera del demo; no fabricar disponibilidad, ETA, calificaciones, seguridad o pagos.
- **Mapa con propósito:** cámara que no pelea con el usuario; paneles no tapan puntos/acciones; contexto estable al abrir teclado o modal.
- **Consistencia:** tokens, iconos y animaciones coherentes; español argentino, sin errores técnicos crudos ni promesas falsas.
- **Accesibilidad:** objetivo inicial de toque mínimo 44 pt iOS / 48 dp Android; contraste medido con referencia WCAG AA, etiquetas/roles, estado no comunicado solo por color, texto grande sin recortes y foco útil. Verificar criterios oficiales vigentes antes de certificar cumplimiento.
- **Movimiento:** respetar movimiento reducido; efectos/vibraciones no retrasan acciones. Medir en teléfonos, sin prometer 60/120 fps sin evidencia.
- **Conductor:** controles grandes, lectura rápida, sonido configurable, navegación externa y regreso reconciliado. Reducir interacción durante conducción.

Cada pantalla contempla normal, vacío, cargando, sin conexión, error, sesión vencida y permisos insuficientes cuando aplican. Skeletons/timeouts/reintentos tienen salida útil. Preservar datos de formulario ante fallos recuperables.

## Matriz mínima

| Flujo | Casos imprescindibles | Evidencia |
| --- | --- | --- |
| Ingreso | Número inválido; código incorrecto/vencido/reutilizado; reenvío/límites; concurrencia; reinicio/logout | API + ambas interfaces |
| Registro | Incompleto/duplicado, vehículo, pendiente/aprobado/suspendido, pasajero sin permisos de conductor | API + navegación |
| Cotización | Sin GPS, permiso denegado, ambigüedad, pin manual, cobertura, ruta fallida, precio vencido | API + UI + contraste geográfico |
| Despacho | Doble toque/reintento, cero conductores, expiración/rechazo, empate, doble aceptación, cancelación concurrente | Integración/concurrencia |
| Retiro/PIN | Distancia, llegada, PIN incorrecto/límite, inicio repetido, cancelación concurrente | API + dos clientes |
| Viaje/GPS | Foreground/background, bloqueo, Waze/Maps, GPS/red perdida, reconexión, reapertura, datos atrasados | Build nativo + teléfonos |
| Chat/contacto | Autorización, duplicados, fallos/reintentos, disponibilidad posterior y ocultamiento de datos | API + UI |
| Pago | Efectivo repetido; sandbox aprobado/rechazado/pendiente; webhook repetido/falso/fuera de orden; monto/moneda/referencia; propina/devolución | Integración sandbox + registros |
| Historial/ganancias | Vacío, paginación, fecha local, totales/propinas, calificación repetida sin duplicar conteos | API + UI |
| Cuenta/datos | Logout/revocación, eliminación con viaje activo, retención, acceso ajeno | API + UI |
| Operación | Roles, aprobación/suspensión, acciones auditadas, incidentes y conciliación | API + herramienta interna |

## Entornos y dispositivos

- Automatización que escribe usa base/rama aislada y cuentas etiquetadas. Revisar el destino antes de ejecutar scripts existentes.
- `app.request` valida lógica HTTP; no valida DNS, red pública, build, permisos nativos ni recorrido entre teléfonos.
- Probar claro/oscuro, pantalla compacta/estándar/grande, teclado, áreas seguras, texto ampliado, lector y movimiento reducido. Capturas identifican estado/entorno y excluyen datos reales.
- Ensayar latencia/red intermitente. Registrar método/dispositivo al medir; definir presupuestos tras una línea base.
- iOS primero; Android tiene matriz propia. Expo Go/web no sustituyen build propia para tracking en segundo plano.

## Definición de terminado

1. Criterio de tarea cubierto; rutas/acciones accesibles.
2. Verificaciones relevantes pasan; registrar comando, entorno, resultado y pendientes.
3. Casos negativos/concurrencia donde hay riesgo real de duplicación o acceso indebido.
4. Evidencia visual si cambia UI; nativa si usa capacidades del dispositivo.
5. Documentación actualizada; diff sin secretos/trabajo ajeno.
6. Sin defectos críticos/altos conocidos en el flujo declarado listo. Una limitación mantiene pendiente el criterio afectado.

Severidad: crítico = acceso indebido, pérdida de datos/dinero o riesgo grave; alto = bloqueo de ingreso/viaje/cobro sin recuperación; medio = degradación con alternativa; bajo = detalle menor. No bajar severidad para cerrar una etapa.
