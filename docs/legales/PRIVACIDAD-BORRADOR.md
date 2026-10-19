# Política de privacidad — borrador interno

18/10/2026, Codex. Basado en [PRIVACIDAD-DATOS](../PRIVACIDAD-DATOS.md), versión local de la API. **No aprobado ni listo para publicar.** Campos pendientes y diferencias con producción deben resolverse antes de convertirlo en la política pública. No acredita cumplimiento legal por sí mismo.

## Responsable y contacto

MOVI es el nombre de la aplicación. El responsable del tratamiento es **[PENDIENTE: nombre o razón social, identificación y domicilio]**. Para consultas sobre tus datos podés escribir a **[PENDIENTE: canal de privacidad real]**. Vigencia de esta política: **[PENDIENTE: fecha aprobada]**.

## Información que utiliza la app

Al ingresar usamos tu número de teléfono y la información necesaria para verificarlo y mantener tu sesión. Podés completar tu nombre y los datos de perfil admitidos por la app. Si usás el modo conductor, también se registran tus datos de conductor y vehículo, como marca, modelo, color y patente, junto con el estado de revisión de la cuenta.

Para gestionar un viaje usamos origen, destino, ubicación, recorrido, horarios, estados, precio, medio y estado de pago, y las calificaciones, comentarios, propinas o mensajes que se generen. Si guardás lugares, se conservan los lugares que elegiste. El servidor también mantiene información técnica de sesión, códigos de verificación y registros operativos para controlar accesos y acciones.

No agregamos a esta descripción documentos, contactos de tu agenda, datos de tarjetas o usos publicitarios que no estén demostrados en la implementación. Si se incorporan, deberá revisarse esta política antes de habilitarlos.

## Para qué se utiliza

La información permite verificar el ingreso, gestionar las cuentas de cada modo, cotizar y coordinar viajes, comunicar a las partes durante el recorrido, registrar cobros y actividad, y atender consultas e incidencias. Los controles técnicos ayudan a impedir accesos indebidos, asignaciones duplicadas y cambios de estado no permitidos. **[PENDIENTE: responsable legal debe definir y validar finalidades y fundamento de cada tratamiento, incluyendo conservación].**

## Ubicación

La ubicación permite mostrar el punto de partida, conductores disponibles y el recorrido. En el modo conductor el seguimiento puede continuar en segundo plano cuando está conectado o tiene un viaje activo, según los permisos del dispositivo. El pasajero y el conductor tienen funciones y sesiones separadas dentro de una sola aplicación.

El servidor rechaza nuevas ubicaciones del conductor cuando está desconectado y sin viaje activo. La última ubicación puede permanecer en su ficha hasta eliminar esa cuenta. El comportamiento efectivo de los permisos y del apagado del sensor debe comprobarse en el binario que se publique; el ensayo nativo sigue pendiente. No convertir esta última observación interna en una promesa no verificada.

## Con quién se comparte información

Durante el viaje se muestra a cada participante la información necesaria del otro. El teléfono del pasajero se entrega al conductor asignado mientras el viaje está activo. Las rutas de chat requieren pertenecer al viaje y dejan de estar disponibles al cerrarlo; la ubicación en vivo no se devuelve después de finalizar o cancelar el viaje.

La infraestructura de la API utiliza Vercel y Neon. Las búsquedas y rutas pueden enviar consultas y coordenadas a Google o a OSRM/Photon, según la configuración activa. Si se habilita el envío de SMS, el proveedor recibirá el número y el contenido necesario para entregar el código. Si se habilita Mercado Pago, habrá tratamiento de información del pago por ese proveedor. **[PENDIENTE: confirmar proveedores efectivamente habilitados, condiciones, países y transferencias antes de publicación].** La región São Paulo de API/base no demuestra que todos los proveedores y respaldos traten datos solo en ese lugar.

## Conservación y eliminación

Podés solicitar la eliminación desde la cuenta del modo que estés usando. **Eliminar pasajero no elimina conductor, ni a la inversa.** Si utilizás ambos, debés realizar el procedimiento en cada modo. La app impide eliminar la cuenta durante un viaje en curso; el conductor debe resolver también un viaje asignado antes de eliminar su modo.

La eliminación revoca las sesiones de ese modo y borra su perfil. Al eliminar pasajero se eliminan además lugares guardados, cotizaciones, registros asociados de espera y notas/mensajes según el comportamiento documentado. Al eliminar conductor se eliminan su perfil, vehículo, ficha de ubicación y mensajes asociados. El histórico y los importes de los viajes permanecen sin el vínculo directo a la cuenta eliminada. Pueden conservar coordenadas, direcciones, recorridos, horarios y comentarios: **esto no equivale a anonimización total**.

Los registros de códigos, auditoría operativa, logs de infraestructura y respaldos no tienen una purga integral demostrada por el flujo actual. **[PENDIENTE: definir motivos, plazos exactos, procesos de purga y tratamiento de respaldos por categoría].** No afirmar que todo se borra de inmediato ni inventar una cantidad de días.

## Consultas y solicitudes

Podés solicitar acceso a tus datos y su rectificación, actualización o supresión. La [AAIP explica estos derechos y sus vías de reclamo](https://www.argentina.gob.ar/aaip/datospersonales/derechos). **[PENDIENTE: establecer el procedimiento y verificar los plazos aplicables con el responsable legal, sin sustituirlos por tiempos de soporte inventados].** La AAIP señala que deben informarse claramente finalidad, destinatarios y responsable; los campos abiertos de este borrador impiden darlo por completo.

Para consultas, correcciones o solicitudes relativas a tus datos, usá **[PENDIENTE: contacto verificado]**. Se deberá informar qué información mínima se pide para verificar tu identidad, quién atiende y el procedimiento aplicable. No pedir tokens, PIN de viaje ni códigos de acceso por un formulario o correo de soporte.

## Cambios

Las modificaciones relevantes se comunicarán mediante **[PENDIENTE: mecanismo de aviso]**. La versión vigente deberá estar disponible en una URL pública estable con su fecha. Antes de publicar, contrastar esta versión con servicios, datos y funciones de la build y API efectivamente destinadas a usuarios.

Referencia interna de preparación para tienda, consultada el 18/10/2026: [Apple, eliminación de cuenta](https://developer.apple.com/news/?id=12m75xbj). Apple requiere iniciar la eliminación desde la app si esta permite crear cuentas. El acceso web de soporte complementa ese flujo; no lo reemplaza ni demuestra cumplimiento de todos los requisitos de revisión.
