# canvasToast

Una notificación animada (un «toast») dibujada con Canvas 2D: aparece, puede
empezar cargando, se abre con su descripción, se queda y se va. Se pinta en
cualquier momento de su animación, así que sirve igual para mostrarla en
pantalla que para exportar un video fotograma a fotograma.

**No depende de nada:** ni React, ni Konva, ni el resto de la app. Para
usarla en otro proyecto basta con copiar esta carpeta (un test lo comprueba:
`canvasToast.test.ts`).

## Archivos

| Archivo            | Qué hace                                                                               |
| ------------------ | -------------------------------------------------------------------------------------- |
| `toastTypes.ts`    | Los tipos: `ToastConfig`, `ToastKind`, `ToastTheme`, `ToastAnchor`, `ToastRgb`.        |
| `toastTiming.ts`   | Cuánto dura cada parte (`toastTiming`).                                                |
| `toastFrames.ts`   | Cómo se ve en cada segundo de su animación (`toastFrameAt`).                           |
| `toastSizes.ts`    | Las medidas fijas: el ancho de la caja, el alto de la cápsula, los márgenes…           |
| `toastLayout.ts`   | Lo que mide con sus textos: la cápsula, las líneas de la descripción y el alto.        |
| `toastColors.ts`   | Los colores de cada tipo, la paleta y el título siempre legible (`toastColors`).       |
| `toastPath.ts`     | La silueta: la cápsula unida a la caja con curvas suaves.                              |
| `paintToast.ts`    | Lo pinta todo en un `CanvasRenderingContext2D`.                                        |
| `toastSequence.ts` | Varias seguidas, sin cruzarse: dónde puede empezar cada una, empujar a las siguientes… |

## Uso

```ts
const config: ToastConfig = {
  kind: "success",
  title: "Cambios guardados",
  description: "Tus cambios se guardaron correctamente.",
  isLoading: false,
  loadingText: "",
  loadingSeconds: 2,
  staySeconds: 7,
  theme: "light",
  hasColorBackground: false,
  anchor: "top-center",
  accent: null,
};
const fontFamily = "Rubik, sans-serif";

const layout = layoutToast(config, (text, role) => {
  ctx.font = toastFont(role, fontFamily);
  return ctx.measureText(text).width;
});
const timing = toastTiming(config);

// En cada frame (o en cada fotograma del video):
ctx.save();
ctx.translate(x, y); // la esquina del marco
ctx.scale(scale, scale); // de unidades de notificación a píxeles
paintToast(ctx, {
  layout,
  frame: toastFrameAt(seconds, timing),
  colors: toastColors(config),
  kind: config.kind,
  fontFamily,
});
ctx.restore();
```

- El marco mide `layout.width` × `layout.height` unidades. La sombra sale un
  poco de él.
- `isToastMoving(seconds, timing)` dice si hace falta repintar en cada frame:
  quieta y abierta, no.
- Carga la fuente antes de medir y pintar (`document.fonts.load`), o el texto
  saldrá con otra letra.
- Los tiempos (`toastTiming`, `toastSequence`) y las medidas fijas
  (`toastSizes`) van aparte del dibujo: quien solo ordena varias seguidas no
  carga lo que pinta.
