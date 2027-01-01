# Guardado automático

[← Volver al README](../README.md)

El dibujo se guarda solo en el navegador mientras se edita (`features/autosave`). Al recargar la página, o si el móvil la cierra en segundo plano, el inicio muestra **Seguir editando**, que lo abre como estaba.

## Qué se guarda

- **El documento:** la foto o el video, los trazos, los elementos, el fondo, los filtros, el audio y su tamaño.
- **Cómo se estaba editando:** deshacer y rehacer (del dibujo y del video), el pincel y sus ajustes, el elemento seleccionado, el momento del video y el texto que se está escribiendo.
- **No se guardan** el zoom (se ajusta a la pantalla) ni los paneles abiertos.
- **Un lienzo en blanco sin tocar** tampoco: no hay nada que perder. Si está vacío pero tiene pasos por deshacer o rehacer, sí: tras «Borrar el dibujo», Deshacer lo recupera aunque se recargue la página.

Todo queda en el equipo del usuario: no se envía a ningún servidor.

## Cómo se guarda

En IndexedDB, la base de datos del navegador, con `idb-keyval`. Cada dibujo son varios registros (`utils/drawingStorage.ts`):

| Registro    | Qué lleva                                                                         |
| ----------- | --------------------------------------------------------------------------------- |
| `info`      | La versión del formato y la fecha: basta para saber que hay uno                   |
| `drawing`   | Qué entradas y archivos forman el documento y cada paso de deshacer               |
| `entry`     | Un trazo o una versión de un elemento                                             |
| `file`      | La foto, el video, una imagen, un GIF, un sticker, la foto de un marco o el audio |
| `thumbnail` | La miniatura                                                                      |

- **Solo se escribe lo nuevo.** Los trazos y los elementos no cambian nunca (un cambio crea otro objeto) y el historial comparte los suyos con el documento. Cada uno se guarda una vez, con un número, y cada paso de deshacer es una lista de números (`utils/drawingRecorder.ts`).
- **Nunca queda un dibujo a medias.** Los archivos se escriben primero; las entradas nuevas y la lista que las usa, juntas en una transacción: o quedan las dos cosas o ninguna. Lo que sobra se borra después.
- **Cuándo** (`utils/drawingSaver.ts`): medio segundo después del último cambio, cada 3 s si los cambios no paran, y enseguida al ocultarse la página, que en el móvil es el último momento seguro.
- **Las imágenes insertadas** y las fotos con marco usan direcciones `blob:`, que dejan de valer al recargar: se guarda su archivo y al abrir tienen una dirección nueva (`features/images/utils/objectUrlFor.ts`).

## Qué dibujo se ofrece

- **Uno por pestaña.** `sessionStorage` recuerda cuál es el de cada una, y un candado (Web Locks) impide que otra lo abra o lo borre.
- **En una pestaña nueva,** el más reciente que no tenga abierto otra.
- **Se borra** al abrir otra cosa (el inicio pregunta antes). Los de pestañas ya cerradas, a los 7 días.

## Al abrirlo

- El código que lo lee se descarga aparte del inicio (`utils/savedDrawings.ts`).
- **Antes de pintar se esperan los papeles** de los pinceles que usa. El papel de un pincel se fija con su primer trazo: sin esperar, un dibujo con Grafito o Acuarela saldría con otro grano.
- **Todos los trazos se vuelven a pintar.** Medido en Edge con 300 trazos en un lienzo de 1080×1920 (servidor de desarrollo):

  | Pinceles                 | Ordenador | Móvil lento (CPU ×6) |
  | ------------------------ | --------- | -------------------- |
  | Pluma                    | 0,1 s     | 1,3 s                |
  | Grafito y Acuarela       | 1,7 s     | 12,7 s               |
  | Pluma y Mezclar con agua | 3,2 s     | 10,1 s               |

- **Si falta el archivo de una imagen**, se abre lo demás. Si falla la foto o el video, sale «No se pudo abrir tu dibujo» y el dibujo no se borra: se puede reintentar.

## La miniatura

Sale de las capas del lienzo que ya están en pantalla (`editor/stage/documentSnapshot.ts`), no de una exportación. Para la app unos 50 ms en un móvil lento, así que se hace como mucho cada 5 s y nunca mientras se aprieta la pantalla.

## Si no se puede guardar

La prueba es guardar de verdad, no preguntar cuánto espacio queda: Chrome responde siempre «lo que ya usas + 10 GB», aunque el disco esté lleno.

- **Un video que no cabe:** sale un aviso y no se vuelve a copiar con cada cambio, solo al volver a la app.
- **Falta espacio para lo demás** (una foto, un sticker, los trazos) **o el navegador no lo permite:** un aviso por visita, que dice cuál de las dos cosas es, y se vuelve a intentar con cada cambio.
- **Mientras falte espacio** (`stores/saveStatusStore.ts`), el botón ⋮ lleva un aviso ámbar y encima de su menú se explica qué pasa y qué hacer. Se quita solo en cuanto algo se guarda.
- **Al volver a la app** (la página se ve otra vez o la ventana recibe el foco) se reintenta lo que falló: el usuario puede haber salido a liberar espacio.
- **Estos avisos duran 10 s,** más que los demás (4 s): dicen que se puede perder el trabajo.
- **«Actualizar»** solo pide confirmación en estos casos.

Lo que no se puede asegurar:

- el trazo que se está haciendo justo al recargar, y un video que aún se está copiando;
- que el navegador conserve los datos: el usuario los puede borrar, y Safari borra los de una web sin instalar que lleva unos 7 días sin abrirse.

## Al cambiar el documento

Los dibujos guardados con la versión anterior de la app se abren con la nueva. **Al añadir algo a lo que se guarda** (`utils/savedDrawing.ts` y los tipos de `editor/model/types.ts`):

- **Un campo nuevo** en un elemento o un trazo: los guardados no lo tienen. Tiene que ser opcional, o ponerse su valor de partida en `utils/restoreDrawing.ts`, como hace `restoreBrush` con los pinceles nuevos.
- **Un campo del store que haya que conservar:** añadirlo a `SavedDrawing`, a `RestoredDocument` y a `SAVED_KEYS`.
- **Un elemento nuevo que se pinta con un archivo del usuario** (`src`): añadirlo a `SourceFileElement` y a `hasSourceFile` (`editor/model/types.ts`). Con eso se guarda su archivo, al abrirlo tiene una URL nueva y no se suelta mientras se usa.
- **Un cambio que la versión anterior no sabría leer:** subir `DRAWING_VERSION`. Va por la 3. La 2 fue por las fotos con marco: la anterior no sabía que llevan un archivo y lo habría borrado. La 3, por el audio de un video, que va en el historial del video: la anterior esperaba en cada paso solo el trozo (`toVideoSnapshot` abre los de antes). Un dibujo de una versión más nueva no se ofrece ni se borra antes de los 7 días.
- **Quitar un pincel, una fuente o un filtro** también afecta a los guardados: hay que decidir qué se pone en su lugar.
