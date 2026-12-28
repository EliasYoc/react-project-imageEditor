# Clima

[← Volver al README](../README.md)

El sticker de clima es un elemento del lienzo: una tarjeta cuadrada con una escena del tiempo (8 diseños, pintados con WebGL) y la temperatura que escribe el usuario, en °C o °F. Puede estar quieto o moverse, y sale en la imagen y en el video exportados. Hay uno como mucho por documento.

**Por qué la temperatura se escribe a mano:** la app no consulta el tiempo real. Las APIs gratuitas que permiten un uso comercial piden un servidor propio que haga de intermediario (para identificarse, guardar en caché y no repartir la IP de cada usuario), y la app no tiene servidor. Así funciona sin conexión y no manda nada fuera.

## Lo que ve el usuario

- **Ponerlo:** + (Insertar) → «Añadir clima» (`ADD_WEATHER_MENU_ITEM`, en `features/weather/utils/openWeather.ts`, que `EditorShell` pasa al menú con `extraItems`, también en un video). Sale seleccionado, en modo Texto y con su panel abierto.
  - **Dónde:** en el centro de lo que se verá junto al panel (en el móvil, encima de la hoja; en el escritorio, a la izquierda del panel lateral), con el 40 % del lado más corto de lo que se ve y dentro del documento (lo de fuera no se exportaría). El panel aún no está abierto, así que su tamaño se calcula (el 55 % de la hoja compacta, o `--panel-width`). Las cuentas para colocarlo junto al panel están en `editor/stage/placeBesidePanel.ts`: son las de la tarjeta de la canción, y `newStickerSpot` la comparte con los stickers de hora y fecha.
  - **Cómo empieza:** Soleado, Animado y a 24 °C; con el navegador en inglés de Estados Unidos (`en-US`), a 75 °F. Antes se carga su fuente, Rubik (700 y 600), para que la temperatura salga bien desde el principio.
  - **Solo hay uno:** con uno puesto, «Añadir clima» lo selecciona y abre su panel.
- **El panel «Clima»** (`WeatherPanel`, el `Panel` de siempre, con `isCompactSheet`):
  - **La nota bajo el título** dice que no es el clima real y por qué: la app funciona sin conexión y no recopila datos. Si algún día se añaden estadísticas de uso o el clima real, hay que cambiarla (`WEATHER_TEXTS.description`).
  - **La vista previa** (`WeatherPreview`, 132 px): el sticker como queda, moviéndose si es Animado. Lleva su propio reloj (`onPageFrame`): el del lienzo está en pausa con el panel abierto.
  - **«Temperatura»** (`TemperatureField`): «±», el campo y «°C | °F».
    - Enteros de −90 a 60 °C (de −130 a 140 °F): el campo no deja escribir otra cosa, ni letras ni decimales ni un número fuera del rango (`isAllowedTemperatureText`; con 7 escrito, el 0 de «70» no entra). El sticker muestra lo escrito mientras se escribe. **Vacío, el sticker sale sin temperatura** (ni el número ni la unidad), solo con su escena, y también las cards; con solo el signo, igual, y al salir del campo el signo se borra. Lo escrito seguido es un solo paso del historial (`TEMPERATURE_MERGE_KEY`).
    - «±» cambia el signo: el teclado numérico del iPhone no tiene signo menos. No le quita el foco al campo, así el teclado del móvil no se cierra. Se desactiva si con el otro signo se saldría del rango (con −80 °C, porque 80 °C no se permite).
    - El campo usa 16 px: con menos, Safari de iOS amplía la página al escribir.
    - Cambiar de unidad convierte el número desde lo que se escribió, no desde lo que se ve: 71 °F → 22 °C → 71 °F, sin desviarse.
    - **Si la temperatura no tiene sentido con el diseño, el sticker sale sin ella** (`DESIGN_TEMPERATURES`): Soleado, Lluvia y Tormenta, desde −11 °C para abajo, y Nieve, desde 6 °C para arriba (los límites que decidió el dueño); Sol y nubes, Nublado, Niebla y Noche, con cualquiera. Se compara la temperatura redondeada en °C, así que no depende de la unidad (13 °F son −11 °C). Una nota bajo el campo dice por qué («Con Nieve, la temperatura solo se ve hasta 5 °C.», en la unidad en que se ve), y el lector de pantalla la anuncia (`role="status"`). Las cards lo muestran antes de elegir: la de un diseño en el que no tiene sentido sale sin número.
  - **«Movimiento»:** Quieto | Animado. Quieto muestra un momento fijo de cada escena (`stillSeconds`; en Tormenta, el relámpago).
  - **«Diseño»** (`WeatherDesignPicker`): Soleado, Sol y nubes, Nublado, Lluvia, Tormenta, Nieve, Niebla y Noche, en una rejilla de 4 × 2 (`ToggleGroup` de Radix: las flechas pasan de uno a otro). Cada card (`WeatherThumbnail`) es la escena quieta con la temperatura encima. La escena se pinta una vez, con el mismo shader (`weatherThumbnailScene`, que la guarda por diseño y tamaño), y al cambiar la temperatura solo se vuelve a escribir el número. Así las cards siempre coinciden con el sticker, sin imágenes aparte.
- **Con el panel abierto**, el sticker del lienzo se queda quieto, como todo con un panel abierto (no usa `keepAnimationsRunning`); se mueve la vista previa. En el móvil, el documento se ajusta encima de la hoja (`editor/stage/useSheetInset.ts`, como en las notificaciones).
- **Su barra** (`ElementActions`): «Editar el clima» (lápiz, `WeatherEditButton`), «Traer al frente», «Enviar atrás» y «Eliminar». No se voltea (la temperatura saldría al revés) ni se duplica (solo hay uno). El panel se abre con el lápiz.
- **Tocarlo ya seleccionado** pasa al siguiente diseño, en el orden del panel (`changeStickerLook`, en `editor/stage`), también con el panel abierto. Si la temperatura no cuadra con el diseño nuevo, se oculta, como al elegirlo en el panel.

## Las escenas (`editor/elements/weather/`)

- **`weatherShader.ts`:** un programa de WebGL 1 con una rama por diseño, en unidades del sticker (de 0 a 200, con el origen arriba a la izquierda). Todo sale del segundo (`time`), sin estado: el lienzo, la vista previa y la exportación pintan el mismo momento. Abajo a la izquierda, las escenas dejan sitio a la temperatura.
  - **El ruido no usa senos** (`hash4`, `hash1`, como en los filtros): con números grandes, el seno pierde precisión en algunos móviles.
  - **Cada escena:** el sol late y sus rayos giran; las nubes son bolas con los bordes deshilachados por el ruido; la lluvia va por columnas y celdas, como el filtro Lluvia, en dos capas; la tormenta tiene un destello cada 4,5 s, con un relámpago distinto en cada vuelta; la nieve, tres capas de copos; la niebla, dos capas de bandas; la noche, estrellas que titilan, la luna y una nube que cruza.
  - **El segundo, dentro de una hora** (`SHADER_TIME_PERIOD` en `weatherWebGl.ts`): con números mayores, la lluvia y la nieve temblarían. Una vez por hora, la escena da un salto.
- **`weatherWebGl.ts`:** un solo pintor, con un contexto de WebGL, para el lienzo, la vista previa, las cards y la exportación. Se crea la primera vez. Sin GPU (`failIfMajorPerformanceCaveat`) no se crea, y si la GPU pierde el contexto (pasa en móviles) se crea otro. `paintWeatherScene` devuelve su canvas, que hay que copiar enseguida.
- **`drawWeather.ts`:** recorta las esquinas (el 18 % del lado), copia la escena y escribe la temperatura en 2D, con Rubik, nítida a cualquier zoom y encogida si no cabe (`temperatureFit`). La escena se pinta al tamaño con que se ve, por escalones para no cambiar el canvas de WebGL en cada paso del zoom (`sceneSide`), como mucho 1024 px en el lienzo y 2048 al exportar. `drawWeatherScene` y `drawWeatherTemperature` van por separado para las cards.
- **Sin WebGL** sale el diseño sencillo: el color de cada diseño y su icono de lucide, dibujado con `Path2D`.
- **`weatherDesigns.ts`:** el orden del panel y, de cada diseño (`WEATHER_LOOKS`), el color de la temperatura (oscura en Nieve y Niebla, blanca con una sombra suave en los demás), el diseño sencillo y su momento de Quieto.
- **`weatherTemperature.ts`:** la conversión, el rango, leer lo escrito (acepta «-» y «−») y escribirlo con el signo menos tipográfico, y con qué temperaturas la lleva cada diseño (`stickerTemperature`, que usa el dibujo). Los valores de partida van aparte (`weatherDefaults.ts`): el store los usa y entra entero en el chunk del inicio, que así no carga con la conversión.
- **`weatherFonts.ts`:** la fuente y sus dos pesos, que usan el dibujo, el lienzo, el panel y la exportación.
- **Cuánto cuesta:** en un Radeon integrado, cada escena a 512 px tarda de 1 a 2 ms con la copia (Soleado, 3,4). En el lienzo, el sticker mide unos 300–600 px de pantalla.

## Modelo, store y lienzo

- **`WeatherElement`** (`whatTask: "weather"`): `design`, `typed` (lo que escribió el usuario, con su unidad, o `null` con el campo vacío), `unit` (la que se ve) e `isAnimated`. Lo que se ve se calcula (`shownTemperature`), no se guarda.
- **El store:** `addWeather` (si ya hay uno, devuelve el suyo sin añadir un paso al historial), `startWeatherEditing`, `stopWeatherEditing` e `isEditingWeather`. Los cambios van por `editElement`. `duplicateElement` no lo duplica. Si deshacer lo quita, el panel se cierra.
- **En el lienzo** (`WeatherNode`): un `Shape` de Konva con `weatherNodeConfig`. Si es Animado, repinta su capa cuando cambia el tiempo de las animaciones (`onAnimationTick`): en un video, el del video. Si el tiempo no cambia (con un panel abierto, el reloj está en pausa), no vuelve a pintar la escena. No se ve hasta tener sus fuentes (`useWeatherFonts`); si fallan, sale con la de reserva.
- **`selectHasAnimatedElements`** cuenta el clima Animado: deja exportar como video.

## Al exportar (`features/export`)

- **`createElementsRenderer`** lo pinta con el mismo `weatherNodeConfig`, en el segundo de cada fotograma (en un video, el del video), a la resolución de salida y con sus fuentes ya cargadas.
- **Animado:** deja elegir entre imagen y video de 30 o 60 fps. El video dura lo de siempre (`contentVideoSeconds`): con audio, el trozo; con notificaciones, hasta que termina la última; si no, 15, 30 o 60 s, a elegir.
- **Quieto** no cuenta como animación: se pinta una vez, en su momento fijo.
- **La imagen** lo muestra como se ve en el lienzo en ese momento.

## Tests

- `weatherTemperature.test.ts`: la conversión, ir y volver de unidad sin desviarse, el rango, leer lo escrito y el «±».
- `drawWeather.test.ts`: la tabla de diseños completa, el escalón de la escena y el ajuste de la temperatura.
- `editorStore.test.ts` («clima»): uno solo, lo escrito seguido en un paso, el panel al deshacer, y que Animado deja exportar como video.
- `e2e/weather.spec.ts`: añadirlo, 30 °C → 86 °F → 30 °C, «Añadir clima» otra vez abre el mismo, y el video exportado lo tiene en su sitio.
- Los que faltan están en `TESTS-PENDIENTES.md` («El sticker de clima»).
