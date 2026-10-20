# Funciones de la app (inventario al 20/10/2026)

Claude Code, a pedido de Santino, antes del primer envío a App Store. Es lo que **hay en el código y en la API de producción**; "probado" significa probado en la web contra una base de pruebas, **no en un iPhone** salvo donde se aclara. Lo que falta para publicar está en [PUBLICACION-APPSTORE](PUBLICACION-APPSTORE.md).

## Una sola app, dos modos (`ar.movi.app`)

Se elige desde Tu cuenta: **pasajero** (por defecto) y **conductor** ("Manejá con MOVI", sin pedir otro SMS). Cada modo tiene su propia sesión y se eliminan por separado. Claro, oscuro y automático.

## Pasajero

| Área | Qué hace |
| --- | --- |
| Ingreso | Continuar con **Google**, **Apple** o celular + código por SMS (el SMS todavía no está activo en producción); modo invitado para ver precios sin cuenta |
| Mapa | Ubicación automática con aviso propio antes del permiso, autos cercanos en el mapa (siempre sobre la calle), elegir el punto en el mapa |
| Destino | Búsqueda de direcciones, recientes, **Casa y Trabajo** guardados, origen a mano |
| Cotización | Cuatro categorías (moto, auto, remis, XL) con **precio cerrado antes de pedir**, tarifas versionadas, cobertura por ciudad (hoy Oberá) |
| Pedido | Forma de pago (efectivo; Mercado Pago está en la app pero no activado), nota para el conductor |
| Viaje en vivo | Búsqueda de conductor, conductor en camino con tiempo estimado, llegada, **PIN de 4 dígitos** para subir, viaje en curso, fin |
| Chat | Mensajes con el conductor durante el viaje |
| Después | Calificación con etiquetas y comentario, **propina**, historial con detalle y recibo para compartir |
| Cancelar | Con motivo (sin cargo) |
| Seguridad | Centro de seguridad: compartir el viaje, PIN, llamar al 911, **reportar un problema** y **bloquear** al conductor |
| Cuenta | Datos personales, lugares guardados, forma de pago, personas bloqueadas, soporte y textos legales (cuando hay contacto y enlaces cargados), **eliminar la cuenta**, cerrar sesión |
| Robustez | Aviso de **sin conexión** que se va solo, consultas con tiempo máximo, **sesión vencida** explicada, **actualización obligatoria** (apagada hasta definir una versión mínima, [ACTUALIZACION](ACTUALIZACION.md)) |
| Avisos push | El código está; **apagados** hasta tener la clave de Apple y el proyecto de Expo ([PUSH](PUSH.md)) |

## Conductor

| Área | Qué hace |
| --- | --- |
| Alta | Registro con datos personales, tipo de vehículo, marca, modelo, color y patente; queda **pendiente** hasta que operación lo aprueba (ahí se ve la pantalla de espera) |
| Turno | **Conectarse/desconectarse**; ubicación en segundo plano (permiso "Siempre" con aviso propio, solo mientras está en línea o en viaje) |
| Ofertas | Pedido con cuenta regresiva, distancia, importe; aceptar o rechazar; un conductor por pedido sin dobles asignaciones |
| Viaje | Navegar con **Google Maps o Waze**, "Llegué", **PIN** del pasajero, iniciar, finalizar, **confirmar el cobro en efectivo**, cancelar ("No vino") |
| Chat | Mensajes con el pasajero |
| Plata | Importes del día y de la semana (con propinas), historial y detalle de cada viaje |
| Seguridad | **Reportar** un problema, **bloquear** al pasajero, personas bloqueadas, llamar al 911 |
| Cuenta | Datos y vehículo, sonido de pedidos, navegación preferida, ayuda y privacidad, **eliminar la cuenta** |

## Operación (panel web en ops.moviapp.ar, no es parte de la app)

Ingreso con Google (solo cuentas autorizadas), **aprobación de conductores**, viajes con su línea de tiempo, incidentes y notas, soporte, métricas, **liquidación** y reglas de comisión, tarifas y cobertura, auditoría. Los documentos de los conductores y los pagos reales **no están activados**.

## Lo que la app no tiene (a propósito o todavía)

Android; viajes programados; varias paradas; favoritos de conductores; promociones y referidos; tarjetas guardadas; recuperación de cuenta; **calificar al pasajero**; contacto de emergencia propio; canal de soporte dentro de la app (hoy se abre WhatsApp o el correo si se configuran); subida de documentos del conductor desde la app (la API existe, falta definir dónde se guardan); cobro con Mercado Pago real; reintento automático de acciones (por diseño, para no duplicar viajes ni cobros); **monitoreo de errores** (pensado, sin empezar).
