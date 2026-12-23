# Notificaciones

[← Volver al README](../README.md)

Una notificación es un elemento del lienzo con forma de aviso del móvil (una cápsula con un icono y un título, y debajo una caja con la descripción), que **aparece, se queda y se va**. Sale animada en el video exportado. Una foto, un lienzo o un video pueden llevar hasta **10**, una detrás de otra: nunca salen dos a la vez.

## Lo que ve el usuario

- **Añadirla:** + (Insertar) → «Añadir notificación» (`useAddNotification`, en `features/notification/hooks`, que `EditorShell` pasa al menú con `extraItems`, también en un video). Se desactiva con 10 o si no cabe otra en el audio o el video (`selectCanAddNotification`).
  - **La primera** sale arriba al centro, con el 70 % del lado más corto del documento (en uno apaisado, del alto: así no tapa media imagen) y a un margen del 4 %. Es «Éxito», «Cambios guardados», con descripción, y se queda 8 s.
  - **Las siguientes** van detrás de la última, 1 s después de que termine (o justo al terminar, si no hay sitio para el hueco). Copian su sitio, su tamaño y su fondo; son «Info» y se quedan 5 s. Si así no caben, se quedan lo mínimo.
  - Sale seleccionada, en modo Texto y con su panel abierto. Antes se carga su fuente, Rubik (400 y 600), para medirla bien.
- **El panel** (`NotificationPanel`, el `Panel` de siempre). Se titula «Notificación» o «Notificación 2 de 3», y tiene, de arriba abajo:
  - **La barra de las notificaciones** (`NotificationSequence`): un bloque por notificación en su momento, del color de cada una. Tocar uno pasa a editar esa. Debajo, en una fila que se desliza de lado, «Añadir otra después» y, con más de una, «Quitar la N» (las demás no se mueven), «Mover antes» y «Mover después». Mover cambia la que se edita de puesto con la de al lado (`moveNotification`, `swapWithNeighbor`): las dos se cambian el momento y conservan el hueco entre ellas, así ocupan el mismo tramo y no empujan a las demás ni se salen del audio o el video. En la primera o la última, el botón que no lleva a ninguna se desactiva y el foco del teclado pasa al otro. Avisa si una no cabe entera en el audio o el video, y cuándo ya no cabe otra.
  - **Tres pestañas** (`Segmented`, `NOTIFICATION_TABS`): Mensaje, Tiempo y Estilo, bajo la barra. Al abrirse, el panel empieza en Mensaje; al pasar a otra notificación con él abierto, sigue en la misma pestaña. «Añadir otra después» vuelve a Mensaje con el título enfocado, para escribir el de la nueva (el foco se da en el mismo toque: iOS solo abre el teclado así).
  - **Mensaje:**
    - **Tipo:** Éxito, Error, Aviso, Info o Ninguno. Ninguno («none» en el núcleo) no lleva icono: la cápsula se estrecha (`titleStartOf`), el título va del color del texto (casi negro en Claro, blanco en Oscuro) y no salen los tonos en «Colores»; empieza con «Nuevo mensaje». Cambiar de tipo cambia los textos que no se tocaron (los de `NOTIFICATION_TEXTS`) y deja los escritos. Con el interruptor «Empieza cargando» (`Switch` de Radix), primero gira un círculo con «Guardando…» (o el texto que se escriba) de 2 a 6 s, y después sale el mensaje, del tipo que sea.
    - **Título** (obligatorio, hasta 40 letras) y **Descripción** (opcional, hasta 120). Sin descripción solo sale la cápsula. Un título vacío se marca en rojo y, al cerrar el panel o pasar a otra, vuelve el de antes (`useRestoreEmptyTitle`).
  - **Tiempo:**
    - **«Aparece en»** (`NotificationStartSlider`): en qué segundo empieza, sin cruzarse con las demás. No sale si no tiene hueco para moverse.
    - **«Tiempo que se queda»** (`NotificationStaySlider`): de 5 a 8 s, sin salirse del audio o del video; si no cabe más, el máximo baja y lo dice.
    - **Fases** (`NotificationTiming`; se llama así para no repetir el nombre de la pestaña): una barra con la entrada, la carga, lo que se queda y la salida (con una raya por donde va en el lienzo), sus segundos y el total. «Ver de nuevo» la repite desde el principio.
  - **Estilo:**
    - **Posición:** 6 sitios (arriba o abajo; a la izquierda, al centro o a la derecha). Las de abajo se abren hacia arriba. Después se puede arrastrar a cualquier sitio.
    - **Colores:** fondo «Claro» (sol) u «Oscuro» (luna) con los tonos a su derecha (en un móvil muy estrecho bajan a la línea siguiente), debajo el interruptor «Color de fondo» (`SwitchRow`; `hasColorBackground`) y el tono del icono y del título: uno de los 4 de su tipo, todos del mismo color (verdes en Éxito, rojos en Error, anaranjados en Aviso y azules en Info; Ninguno tiene Gris, Violeta, Rosa y Turquesa; `TOAST_KIND_TONES`, con sus nombres en `TONE_LABELS`). Cada tono tiene su versión para el fondo claro y para el oscuro, y todos llegan a un contraste de 4,5:1; el rojo del tipo en el claro se queda en 4,4 y al pintarlo se oscurece lo justo (`readableColor`). Se guarda la posición del tono: al cambiar de tipo, el segundo verde pasa a ser el segundo rojo. La siguiente notificación copia el tono de la anterior, como el fondo y el color de fondo.
      - **Con «Color de fondo»**, el tono va en el fondo y el texto, el icono y el círculo de «cargando» van en blanco o negro, el que mejor se lea (`colorBackgroundColors`). La versión del tono va al revés que el tema (`toneVariant`): con Claro, la viva (texto negro); con Oscuro, la intensa (texto blanco). Los círculos del panel muestran la versión que se pinta, y «Ninguno» tiene tonos solo con el interruptor activado.
- **Con el panel abierto**, la que se edita se repite en el lienzo una y otra vez (con 0,8 s de pausa entre vueltas) y las demás no se ven. Un video en marcha se pausa y, al cerrar el panel, salta al momento en que esa notificación ya está abierta. El lienzo sigue animándose aunque haya un panel abierto (`keepAnimationsRunning`).
- **En el móvil**, el documento se ajusta encima de la hoja del panel, que se queda baja (como mucho el 55 % de la pantalla, `isCompactSheet` del `Panel`; lo demás se desliza dentro): se ve lo que se cambia (`useSheetInset` suma su alto a `insets.bottom` de la vista).
- **Su barra** (la de debajo del elemento, `ElementActions`): «Notificación anterior» (‹), ▶ (solo en una foto o un lienzo sin audio: las muestra todas, como saldrán en el video), «Siguiente notificación» (›), «Editar la notificación», «Traer al frente», «Enviar atrás» y «Eliminar». No se voltea (el texto saldría al revés) ni se duplica (dos no pueden salir a la vez). Tocarla ya seleccionada también abre el panel. ‹ y › (`NotificationStepButton`) eligen la anterior o la siguiente en el tiempo, así se llega desde el lienzo a las que no se ven: salen con dos o más, se desactivan en la primera o la última, paran el ▶ y, en un video, saltan a su momento (`showNotificationInVideo`, que también usa el panel al cerrarse).
- **Con el panel cerrado:** en una foto o un lienzo se ve quieta y abierta la elegida (la última seleccionada o editada). En un video, o mientras suena el audio, la que toca en ese segundo.

## El núcleo (`lib/canvasToast/`)

El dibujo y los tiempos no importan nada de la app (lo comprueba `canvasToast.test.ts`): se pueden llevar a otro proyecto con un `<canvas>`. Los archivos están en su [README](../src/lib/canvasToast/README.md). Lo importante:

- **Tiempos** (`toastTiming`): aparecer 0,4 s, cambiar al mensaje y abrir la caja 0,5 s, cerrar la caja 0,4 s e irse 0,3 s. Sin descripción ni carga, la entrada es solo aparecer y la salida solo irse. El usuario solo elige lo que se queda.
- **Una detrás de otra** (`toastSequence`): `startRange` (dónde puede empezar sin cruzarse con las de al lado ni salirse del límite), `roomToGrow`, `pushLaterOnes`, `startAfterLast`, `activeSlotAt` y `overflowingSlots`.
- **Cada momento** (`toastFrames`): un muelle para la cápsula y una curva para la caja. `toastFrameAt(seconds, timing)` da cómo se ve en cualquier segundo, sin estado: así la exportación puede pedir cualquier fotograma.
- **Medir y pintar** (`toastLayout`, `toastPath`, `paintToast`): las líneas de la descripción (como mucho 3, con «…»), la silueta de la cápsula con la caja y el dibujo con Canvas 2D.
- **Repartido en varios archivos por tamaño:** el store importa los tiempos, y un archivo que importa el store entra entero en el chunk del inicio. Por eso las medidas (`toastSizes`) y los tiempos van aparte del dibujo (`toastLayout`, `toastFrames`, `paintToast`), que solo carga el editor.

## Modelo, store y lienzo (`editor/`)

- **`NotificationElement`** (`editor/model/types.ts`, `whatTask: "notification"`): la configuración del núcleo (`ToastConfig`), `tone` (cuál de los 4 tonos de su tipo; el núcleo recibe el color en `accent`) y `startSeconds`. Su `x`, `y` es la esquina del lado de la cápsula (arriba si se abre hacia abajo, abajo si se abre hacia arriba; el nodo usa `offsetY`). Así, cuando la caja crece o se encoge, la cápsula no se mueve.
- **`editor/elements/notification/`:** las reglas de la secuencia (`notificationSequence`: el máximo, el límite de tiempo, `placeAfterLast`, `editNotificationInSequence`), dónde va cada posición (`notificationPlacement`), los textos de cada tipo (`notificationDefaults`), la fuente y los colores (`notificationPaint`) y qué se ve en cada segundo (`notificationTimeline`).
- **El límite de tiempo** se calcula, no se guarda (`selectNotificationTimeLimit`): en un video, lo que dura; con audio, el trozo; si no, ninguno. Si el audio se acorta, nada se mueve: el panel avisa y el video se corta al final.
- **El store:** `addNotification`, `editNotification(id, patch, mergeKey?)` (ajusta lo que se queda y la carga a sus límites, y empuja a las de después sin salirse del límite), `startNotificationEditing` y `stopNotificationEditing`. `editingNotificationId` es la del panel; `shownNotificationId`, la que se ve quieta con el panel cerrado.
- **En el lienzo** (`NotificationNode`): un `Shape` de Konva con `notificationNodeConfig`, que pinta el segundo de la animación que le toca (`setNotificationSeconds`) y mide solo su marco abierto, sin la sombra. `editor/stage/notificationClock.ts` decide cuál se ve y en qué segundo: la que se edita (en bucle), la del video o el audio, la del ▶ de su barra, o la elegida, quieta.

## Al exportar (`features/export`)

- **El video:** `createElementsRenderer` pinta en cada fotograma solo la notificación que sale en ese segundo (`notificationAt`), a la resolución de salida y con Rubik ya cargada. En un video, el segundo es el del video; en una foto o un lienzo, desde el principio.
- **Lo que dura** (`animationVideoSeconds`): con audio, el trozo; sin audio y con notificaciones, hasta que termina la última; si no, 15 s. Con notificaciones se pueden elegir 30 o 60 fps.
- **La imagen** muestra la notificación como se ve en el lienzo en ese momento (`notificationViewNow`): en una foto o un lienzo, la elegida, abierta.
