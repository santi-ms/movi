# Política de privacidad — borrador interno

Actualización 19/10/2026, Codex, R-045. Basado en [PRIVACIDAD-DATOS](../PRIVACIDAD-DATOS.md), versión local de la API. **No aprobado ni listo para publicar.** Campos pendientes y diferencias con producción deben resolverse antes de convertirlo en la política pública. No acredita cumplimiento legal por sí mismo.

## Responsable y contacto

MOVI es el nombre de la aplicación. El responsable del tratamiento es **[PENDIENTE: nombre o razón social, identificación y domicilio]**. Para consultas sobre tus datos podés escribir a **[PENDIENTE: canal de privacidad real]**. Vigencia de esta política: **[PENDIENTE: fecha aprobada]**.

## Información que utiliza la app

Podés ingresar con Google o Apple sin indicar un celular cuando ese acceso esté habilitado. Conservamos el identificador estable del proveedor, el correo que este acredite como verificado (incluido correo de retransmisión de Apple, cuando corresponda), nombre disponible e información de sesión. No conservamos el token bruto del proveedor como dato de perfil. Si se habilita ingreso por SMS, usamos el número y la información necesaria para verificarlo. Un correo de perfil que luego se edite no queda verificado por esa edición. Podés completar tu nombre y los datos de perfil admitidos por la app. Si usás el modo conductor, también se registran tus datos de conductor y vehículo, como marca, modelo, color y patente, junto con el estado y motivos de revisión. El celular de contacto del conductor puede no estar verificado por SMS y no reemplaza la revisión de identidad.

Para gestionar un viaje usamos origen, destino, ubicación, recorrido, horarios, estados, precio, medio y estado de pago, y las calificaciones, comentarios, propinas o mensajes que se generen. Si guardás lugares, se conservan los lugares que elegiste. El servidor también mantiene información técnica de sesión, códigos de verificación y registros operativos para controlar accesos y acciones.

No incorporamos contactos de tu agenda, datos completos de tarjeta ni publicidad por este desarrollo. Hay funciones preparadas solo en pruebas que deben informarse antes de activarlas: tokens de notificación/identificador de instalación para avisos del servicio, archivos privados de identidad/licencia/vehículo/seguro para revisar conductores, e información económica de períodos, comisiones, saldos y ajustes. El prototipo de documentación no es un servicio de custodia productiva ni realiza reconocimiento biométrico. **[PENDIENTE: confirmar qué funciones estarán habilitadas y qué documentación se requiere en la versión publicada].**

## Para qué se utiliza

La información permite verificar el ingreso, gestionar las cuentas de cada modo, cotizar y coordinar viajes, comunicar a las partes durante el recorrido, registrar cobros y actividad, y atender consultas e incidencias. Los controles técnicos ayudan a impedir accesos indebidos, asignaciones duplicadas y cambios de estado no permitidos. Se limitan consultas y envíos mediante contadores seudonimizados de cuenta, teléfono, sesión e IP, sin guardar esos valores crudos en el contador; se conservan agregados de fallos/consumo y la infraestructura puede registrar metadatos según sus condiciones. **[PENDIENTE: responsable legal debe definir y validar finalidades y fundamento de cada tratamiento, incluyendo conservación].**

## Ubicación

La ubicación permite mostrar el punto de partida, conductores disponibles y el recorrido. En el modo conductor el seguimiento puede continuar en segundo plano cuando está conectado o tiene un viaje activo, según los permisos del dispositivo. El pasajero y el conductor tienen funciones y sesiones separadas dentro de una sola aplicación.

El servidor rechaza nuevas ubicaciones del conductor cuando está desconectado y sin viaje activo. La última ubicación puede permanecer en su ficha hasta eliminar esa cuenta. El comportamiento efectivo de los permisos y del apagado del sensor debe comprobarse en el binario que se publique; el ensayo nativo sigue pendiente. No convertir esta última observación interna en una promesa no verificada.

## Con quién se comparte información

Durante el viaje se muestra a cada participante la información necesaria del otro. El teléfono del pasajero se entrega al conductor asignado mientras el viaje está activo. Las rutas de chat requieren pertenecer al viaje y dejan de estar disponibles al cerrarlo; la ubicación en vivo no se devuelve después de finalizar o cancelar el viaje.

La infraestructura de la API utiliza Vercel y Neon; Google o Apple intervienen en la verificación de ingreso que elijas. Las búsquedas y rutas pueden enviar consultas y coordenadas a Google o a OSRM/Photon, según la configuración activa. Si se habilita el envío de SMS, el proveedor recibirá el número y el contenido necesario para entregar el código. Si se habilita Mercado Pago, habrá tratamiento del pago en su checkout externo y MOVI conservará referencia, importe, moneda y estado, sin PAN/CVV. Si se habilita push, Expo y los servicios de entrega de Apple/Google procesarán el token y aviso funcional; no se incluye el contenido del chat ni datos del pasajero en el texto del aviso. Un proveedor futuro de documentos privados y su región deben confirmarse antes de recibir archivos reales. **[PENDIENTE: confirmar proveedores efectivamente habilitados, condiciones, países y transferencias antes de publicación].** La región São Paulo de API/base no demuestra que todos los proveedores y respaldos traten datos solo en ese lugar.

## Conservación y eliminación

Podés solicitar la eliminación desde la cuenta del modo que estés usando. **Eliminar pasajero no elimina conductor, ni a la inversa.** Si utilizás ambos, debés realizar el procedimiento en cada modo. La app impide eliminar la cuenta durante un viaje en curso; el conductor debe resolver también un viaje asignado antes de eliminar su modo.

La eliminación revoca las sesiones de ese modo y borra su perfil. La identidad social compartida se conserva para el otro modo y se elimina cuando ya no queda ninguna de las dos cuentas; no implica eliminar tu cuenta de Google/Apple. Los tokens push del modo se eliminan al cerrar sesión o borrar la cuenta si esa función está habilitada; documentos de prueba se eliminan con el conductor. Al eliminar pasajero se eliminan además lugares guardados, cotizaciones, registros asociados de espera y notas/mensajes según el comportamiento documentado. Al eliminar conductor se eliminan su perfil, vehículo, ficha de ubicación y mensajes asociados. El histórico y los importes de los viajes permanecen sin el vínculo directo a la cuenta eliminada. Pueden conservar coordenadas, direcciones, recorridos, horarios y comentarios: **esto no equivale a anonimización total**.

El código técnico propone una purga configurable para códigos vencidos, sesiones vencidas/revocadas, cotizaciones sin usar y chat cerrado, con protección de viajes activos, registros bajo conservación y reclamos abiertos. Está apagada por defecto y no se activó en producción por esta entrega; sus parámetros de prueba no son plazos legales aprobados. La auditoría, los cálculos financieros, los registros de infraestructura y los respaldos no tienen una purga integral demostrada. Los cálculos cerrados conservan el histórico y se desvinculan del perfil eliminado cuando corresponda; esto no equivale a anonimización total. **[PENDIENTE: definir motivos, plazos exactos, procesos de purga y tratamiento de respaldos por categoría].** No afirmar que todo se borra de inmediato ni inventar una cantidad de días.

## Consultas y solicitudes

Podés solicitar acceso a tus datos y su rectificación, actualización o supresión. La [AAIP explica estos derechos y sus vías de reclamo](https://www.argentina.gob.ar/aaip/datospersonales/derechos). **[PENDIENTE: establecer el procedimiento y verificar los plazos aplicables con el responsable legal, sin sustituirlos por tiempos de soporte inventados].** La AAIP señala que deben informarse claramente finalidad, destinatarios y responsable; los campos abiertos de este borrador impiden darlo por completo.

Para consultas, correcciones o solicitudes relativas a tus datos, usá **[PENDIENTE: contacto verificado]**. Se deberá informar qué información mínima se pide para verificar tu identidad, quién atiende y el procedimiento aplicable. No pedir tokens, PIN de viaje ni códigos de acceso por un formulario o correo de soporte.

## Cambios

Las modificaciones relevantes se comunicarán mediante **[PENDIENTE: mecanismo de aviso]**. La versión vigente deberá estar disponible en una URL pública estable con su fecha. Antes de publicar, contrastar esta versión con servicios, datos y funciones de la build y API efectivamente destinadas a usuarios.

Referencia interna de preparación para tienda, consultada el 18/10/2026: [Apple, eliminación de cuenta](https://developer.apple.com/news/?id=12m75xbj). Apple requiere iniciar la eliminación desde la app si esta permite crear cuentas. El acceso web de soporte complementa ese flujo; no lo reemplaza ni demuestra cumplimiento de todos los requisitos de revisión.
