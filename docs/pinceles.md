# Pinceles

[← Volver al README](../README.md)

Hay tres motores en `editor/engine/brushes/`:

- **Tinta** (Pluma, Marcador): perfect-freehand calcula el contorno del trazo y se rellena. El grosor sigue la presión del lápiz o, con ratón y dedo, la velocidad.
- **Sellos** (Lápiz, Tiza, Aerógrafo, Spray, Resaltador, Caligrafía, Neón, Formas, Desenfoque y los borradores): se estampa una punta a lo largo del recorrido, con espaciado, flujo, dureza, curvas de presión y variación aleatoria. Las puntas se dibujan una vez por color y tamaño y se guardan (`tips.ts`): estampar es copiar una imagen.
- **Grano** (Grafito): un lápiz sobre papel con relieve. Recorre el trazo con los mismos sellos, pero cada sello deja una **intensidad**, no color, y el color depende del **papel**:
  - **El papel** (`paperGrain.ts`) es una tesela de ruido de 256 × 256 px, ecualizada (todas las alturas salen igual de a menudo) y fija al **documento**. Al pasar varias veces por el mismo sitio, los huecos blancos no se mueven, como en un papel de verdad. Al exportar a más resolución se interpola y cae en el mismo sitio.
  - **Cuánto cubre** (`grainCoverage.ts`): con poca intensidad (poca presión), el grafito solo toca los relieves y sale más claro; con mucha, cubre casi todo el papel. Es una tabla de intensidad × altura, calculada una vez.
  - **Cómo se pinta** (`grainStamp.ts`, `grainRenderer.ts`): en teselas de 256 px del destino. Cada píxel se queda con la **intensidad máxima** de los sellos que lo tocan, no con la suma, así que el orden no importa. El trazo en vivo, que solo pasa a color la parte que cambia, queda igual que repintado de una vez al soltar o al exportar. Y la memoria no crece con la resolución de la exportación.
  - **Presión con dedo y ratón** (`simulatedPressure.ts`): sale de la velocidad en la pantalla, medida por tiempo (igual a 60 Hz que a 1000 Hz). Despacio, el trazo sale oscuro y grueso; deprisa, claro y fino. Se guarda en los puntos (`hasPressure`), así que se repinta igual. Los demás pinceles no la usan.
  - **Vistas previas:** su trazo es una miniatura, así que pintan un grano por píxel de la pantalla (`grainSize`); con el del documento se vería a manchas.
  - **Medido** en Edge, en un lienzo de 1080 × 1080, con un sombreado grande (600 puntos, pincel de 60 px): mientras se dibuja no se pierden fotogramas, tampoco con la CPU 4 veces más lenta. Lo que cuesta es repintarlo al soltar: el fotograma dura 21 ms, y unos 200 ms con la CPU 4 veces más lenta (entre 185 y 232 ms).

Cada trazo se pinta primero en un **búfer** y luego se compone con su **opacidad** y su **modo de fusión**: un marcador semitransparente no se oscurece donde se cruza consigo mismo, pero sí sobre otro trazo. La variación aleatoria usa una **semilla** guardada en el trazo, así que se repinta siempre igual (al deshacer o al exportar). El **estabilizador** (una "cuerda" medida en píxeles de pantalla) se aplica al capturar los puntos.

Los presets están en `presets.ts`: cambiar uno cambia cómo se ven los trazos ya hechos.

El **resaltador** tiene su propia capa (`layers.ts`), entre el fondo y la pintura, que se **multiplica** con la foto (en el lienzo con `mix-blend-mode: multiply`; al exportar, con el mismo modo). Así tiñe la foto como un rotulador real en vez de verse como un color translúcido. Los borradores borran en todas las capas, y el resaltador queda siempre **debajo de la tinta**, aunque se pinte después (como al subrayar un texto impreso). Cada capa es un `<canvas>` del tamaño de la pantalla, que ocupa memoria aunque esté vacío (unos 7 MB en un portátil, más en un móvil): la del resaltador solo se crea al elegirlo y sigue hasta el siguiente documento (`HighlightLayer.tsx`).

Tres de los pinceles de sellos tienen algo propio:

- **Formas** estampa figuras separadas (el espaciado es mayor que el tamaño): círculos, cuadrados, triángulos, estrellas o una mezcla. La figura se elige con el botón **⋮** de su tarjeta en la biblioteca y **se guarda en el trazo**; en la mezcla, la de cada sello sale de la semilla del sello. Por eso deshacer, rehacer y exportar repiten las mismas figuras.
- **Neón** es un halo del color del trazo con un núcleo blanco encima. El halo de un sello teñiría el núcleo de los anteriores, así que después de cada halo se repasa el núcleo de los últimos sellos. Se hace sello a sello: el trazo queda igual pintado en vivo, por partes, que repintado de una vez.
- **Desenfoque** no pinta con color: su forma es una máscara, y su opacidad, la intensidad.
  - **Qué desenfoca:** la foto, la capa de color y lo ya pintado, resaltador incluido. Los textos y las imágenes añadidas quedan nítidos (son otra capa). El borrador lo quita, y se puede seguir pintando encima.
  - **Cómo:** la pintura y el resaltador se desenfocan **en el sitio** al soltar el trazo (`paint.ts`). El fondo no es un raster de trazos, así que guarda una **máscara** y una copia desenfocada de sí mismo, y se muestra esa copia solo donde hay máscara (`editor/stage/backgroundBlur.ts`). Al cambiar el fondo se rehace la copia; los trazos no se repintan. Con un video de fondo, eso pasa en cada fotograma (ver [Video](video.md)).
  - **Por qué es barato** (`blur.ts`): se desenfoca una **copia reducida** (hasta que el radio queda en 4 px) con el filtro `Blur` de Konva y se dibuja ampliada. El radio es un 2 % del lado corto, así que cuesta casi lo mismo en un lienzo pequeño que al exportar una foto de 12 MP, y se ve igual. Mientras se arrastra no se desenfoca nada: los sellos nuevos **revelan** una copia de todo lo visible que se desenfocó una vez, al empezar el trazo.
  - **Medido** en Edge, en un lienzo de 2048 × 2048: 0,4 ms por movimiento del puntero (igual que el Aerógrafo), 13 ms una vez al empezar el trazo y 17 ms una vez al soltarlo. No crea ningún canvas hasta que se usa por primera vez.

El botón **Rellenar** (bote de pintura, junto al borrador) aplica la herramienta activa a **todo el lienzo** de una vez: un pincel lo cubre con su color y su opacidad, el Desenfoque lo desenfoca todo y un borrador lo borra todo. Es un trazo más (`isFill`, sin puntos): su forma es todo el canvas (`renderStroke`), así que pasa por las mismas capas, se deshace y se exporta como cualquier trazo. Lo que se pinte después queda encima, y el borrador abre huecos por los que se ve la foto.

Al pulsar el botón del pincel activo se abre la **biblioteca**: los ajustes del pincel actual (tamaño, opacidad y estabilización; cada preset recuerda los suyos) y todos los presets con una **vista previa real**, pintada con el mismo motor que el lienzo, con el color y los ajustes actuales.

Los pinceles de dibujo van en dos **grupos**: «Básicos» y «Realistas», los que imitan un material de verdad, como el Grafito (`features/drawing/constants/brushCollections.ts`). Los borradores salen en los dos. Al abrir la biblioteca se ve el grupo del último pincel de dibujo, también si ahora se está borrando.
