# Plan maestro de MOVI

## Objetivo

Construir una plataforma de transporte completa y profesional para Santino: pasajeros, conductores, operación y soporte. Lanzamiento inicial iOS; Android después. El nivel de referencia es la claridad, confiabilidad y calidad visual de las grandes apps de transporte, con identidad propia y alcance operativo controlado.

No confundir amplitud de funciones con preparación para lanzar. La primera versión debe cerrar el ciclo del viaje, cobro y atención de problemas. Las expansiones se preparan sin bloquear ese resultado.

## Alcance del producto

| Superficie | Necesario antes del lanzamiento | Expansión posterior, sin fecha prometida |
| --- | --- | --- |
| Pasajero | Ingreso, ubicación, búsqueda/pin, cotización clara, categoría, pedido, conductor/vehículo, ETA, PIN, chat/contacto, seguimiento, cancelación, cobro, recibo, calificación, historial, soporte, privacidad y eliminación de cuenta | Paradas múltiples, viajes programados, favoritos de conductor, promociones/referidos, cuentas familiares y corporativas, accesibilidad de servicio ampliada |
| Conductor | Alta y revisión, vehículo/documentación, conexión, ofertas, aceptación/rechazo, navegación externa, llegada, PIN, seguimiento, finalización, cobro, ganancias, historial, soporte y cuenta | Incentivos, zonas de demanda, preferencias avanzadas, planificación de jornada, múltiples vehículos según reglas de negocio |
| Operación | Roles, revisión de conductores/documentos, búsqueda de viajes, incidentes, tarifas/cobertura, pagos/conciliación, auditoría, suspensión y soporte | Automatizaciones, analítica avanzada, detección de fraude ampliada, campañas |
| Plataforma | Autenticación/autorización, despacho consistente, pagos idempotentes, push, observabilidad, entornos aislados, migraciones y recuperación verificadas | Optimizar canales en tiempo real, Live Activities/Dynamic Island, escalamiento por evidencia de carga |

Moto, Auto, Remis y XL existen en el modelo; habilitar comercialmente solo las categorías y ciudades confirmadas. No implementar precios dinámicos, penalizaciones, descuentos ni liquidaciones inventando reglas comerciales.

## Secuencia y entregables

### Etapa 0 — base compartida y diagnóstico

Tareas DOC-01, BASE-01 a BASE-03. Revisar diferencias locales/remotas, conservar trabajo de Claude, validar dependencias y comandos, mantener un mapa de rutas y contratos. Definir decisiones vigentes y preguntas que bloquean realmente.

Salida: contexto reproducible, backlog y evidencia; ninguna función declarada lista solo porque tiene pantalla. Esta documentación cubre DOC-01; los demás puntos siguen pendientes.

### Etapa 1 — entornos y conexión

Tareas ENT-01 a ENT-03. Separar demo/pruebas/operación, verificar variables y URL efectiva en la app (ambos modos). Mantener Vercel en `gru1`. Preparar base/rama aislada, fixtures identificables y limpieza acotada. Revisar guardas para que modos de desarrollo no se habiliten por omisión en operación real.

Salida: pruebas repetibles sin tocar datos operativos; builds identifican su entorno; ausencia de configuración falla con un mensaje útil, sin depender de localhost en tienda.

### Etapa 2 — Conductor completo

Tareas CON-01 a CON-06. Implementar las rutas faltantes reutilizando el sistema visual. Cerrar alta → revisión → conexión → oferta → retiro → PIN → viaje → cobro → historial. Recuperar viaje activo después de reinicio y permisos denegados. No asumir que navegación tipada o typecheck detectan archivos de rutas inexistentes.

Salida: circuito funcional completo con un pasajero de prueba, sin enlaces rotos ni pantallas ficticias. Tracking nativo y push tienen sus verificaciones propias; no marcarlos listos con una prueba web.

### Etapa 3 — consistencia, seguridad y contratos

Tareas API-01 a API-06 y QA-01. Modelo explícito de transiciones, protección por propiedad/rol, límites de abuso, validaciones, atomicidad de OTP y despacho, reintentos e idempotencia. Revisar cotizaciones, vencimientos, datos visibles, cancelaciones, propinas y estadísticas. Revisar migraciones aplicadas antes de modificar SQL.

Salida: pruebas de integración y concurrencia demuestran que un viaje no se duplica, no se asigna a dos conductores y no cambia de estado ilegalmente. Usuarios ajenos no acceden a datos del viaje.

### Etapa 4 — servicios y cobros

Tareas INT-01 a INT-04. Adaptadores y mocks se pueden completar sin credenciales. Con acceso disponible, validar SMS, mapas/rutas, push y Mercado Pago en sandbox. Manejar fallos/timeouts, reenvíos y notificaciones duplicadas. Verificar monto, moneda, referencia, autenticidad según contrato vigente del proveedor y transiciones del pago. Diferenciar pago aprobado de simple regreso al enlace de éxito.

Salida: un viaje de prueba cobra el importe correcto una sola vez; errores no generan deuda/pago contradictorio; el usuario recibe avisos relevantes y las apps reconcilian al abrirse.

### Etapa 5 — operación y atención

Tareas OPS-01 a OPS-04. Herramienta web interna mínima con control de roles, revisión de conductores/documentos, viajes, incidentes, cobertura/tarifas y conciliación. Toda acción sensible registra actor, momento y motivo. Implementar soporte y recuperación ante PIN bloqueado, cancelaciones, pagos disputados y ubicación incorrecta.

Salida: el operador puede atender los incidentes del piloto sin editar SQL a mano. Las decisiones financieras reales necesitan reglas confirmadas; la interfaz y los flujos se pueden preparar antes.

### Etapa 6 — calidad de producto

Tareas UX-01 a UX-04, QA-02 a QA-04 y REL-01. Auditoría visual de cada estado con diseño claro/oscuro, accesibilidad, teclado, áreas seguras y tamaños distintos. Pruebas de red y ciclo de vida; medir rendimiento, batería y costo de consultas de ubicación/estado. Alertas y guía de reversión/recuperación, sin optimizaciones especulativas.

Salida: evidencia de los flujos críticos en builds nativos, sin defectos críticos/altos abiertos y sin degradaciones visuales que impidan completar tareas.

### Etapa 7 — beta iOS y piloto

Tareas IOS-01 a IOS-03. Compilar y distribuir la app (modo pasajero y conductor) con cuentas autorizadas; reutilizar Codemagic si funciona, sin migrar de proveedor por preferencia del agente. Hacer piloto controlado con viajes reales solo después de cerrar identidad, documentos, soporte, cobros y requisitos operativos aplicables.

Salida: beta instalada y recorridos ensayados; piloto con registro de problemas y métricas. Instalación, GPS en calle, notificaciones en bloqueo y experiencia humana requieren personas/dispositivos; no sustituir esa evidencia por simuladores.

### Etapa 8 — App Store

Tareas IOS-04 y REL-02. Consultar documentación oficial vigente al preparar el envío. Completar privacidad, permisos, información de la empresa, capturas, descripción, URLs legales, soporte y acceso de revisión coherente con el entorno. Verificar funciones de eliminación de cuenta y retención real de datos.

Salida: artefactos y ficha listos, requisitos documentados y decisión de envío/lanzamiento expresada por Santino. La aprobación pertenece a Apple; no prometerla ni marcarla como tarea automática.

### Etapa 9 — Android y expansión

Tareas AND-01 a AND-03. Después de estabilizar iOS, validar compilación, permisos, mapas, batería, seguimiento, push y enlaces en Android. Preparar pruebas/distribución y ficha según requisitos vigentes de Play Store. Priorizar expansiones usando datos del piloto.

## Trabajo autónomo y dependencias humanas

| Tema | Se puede avanzar sin intervención | Intervención solo cuando falta |
| --- | --- | --- |
| Código y diseño | Pantallas, estados, API, pruebas, mocks, accesibilidad, documentación y correcciones | Preferencias nuevas que cambien el producto; resolver detalles reversibles con criterio propio |
| Infraestructura | Inspeccionar/configurar recursos autorizados, CI, deploys y verificaciones; conservar São Paulo | Inicio de sesión, 2FA, permisos faltantes o contratación/costos nuevos |
| SMS, mapas y pagos | Integraciones, contratos, sandbox con accesos existentes y manejo de fallos | Alta/validación del titular, credenciales no disponibles, compras y cobros reales |
| Negocio | Modelar reglas configurables y preparar opciones sin activar cargos | Ciudad inicial definitiva, categorías, tarifas, comisión, liquidación y cancelaciones |
| Conductores y soporte | Formularios, validaciones, revisión y herramientas internas | Documentación real, aprobación de personas, responsables y horarios de atención |
| Legal y privacidad | Inventario de datos, borradores identificados y requisitos técnicos verificables | Identidad legal, revisión profesional y aceptación/publicación de compromisos legales |
| Tiendas | Pipeline, fichas preliminares, assets, instrucciones y verificaciones con acceso | Cuenta/titular, contratos, autenticación humana y decisión de lanzamiento |
| Pruebas físicas | Guiones, instrumentación, simulaciones y recopilación de evidencia disponible | Teléfonos y personas para recorridos, experiencia y entrega real de notificaciones |

No detener todo el proyecto por estas dependencias: registrar el bloqueo puntual, preparar una solución revisable y continuar con tareas independientes. No crear una cuenta/recurso alternativo sin respetar las decisiones de Santino.

## Puertas de avance

1. **Circuito interno:** Conductor completo + integración de viajes + pruebas críticas en entorno aislado.
2. **Beta externa:** modos de desarrollo aislados, autorización y pagos verificados, soporte operativo y builds nativos utilizables.
3. **Piloto real:** reglas comerciales/operativas confirmadas y pruebas físicas críticas realizadas.
4. **Lanzamiento:** evidencias de calidad, privacidad/legales resueltos, operación preparada y distribución aprobada por el titular/tienda.

No asignar fechas sin medir el trabajo restante. Cada etapa produce una entrega utilizable; revisar estimaciones tras cerrar la anterior. Dependencias y estados concretos: `TAREAS.md`.
