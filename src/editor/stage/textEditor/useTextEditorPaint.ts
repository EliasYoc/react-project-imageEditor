import { Layer } from "konva/lib/Layer";
import type { Text as KonvaText } from "konva/lib/shapes/Text";
import { Stage } from "konva/lib/Stage";
import { useLayoutEffect, useRef, type RefObject } from "react";
import {
  editorPaintMargin,
  editorPaintPixelRatio,
} from "../../elements/textEditorPaint";
import { applyTextFill } from "../../elements/textGradient";
import { createTextLabel } from "../../elements/textShape";
import type { Gradient, Size, TextElement } from "../../model/types";
import { useFontReady } from "../elementHooks";

interface PaintOptions {
  element: TextElement;
  /** Lo que se ve escrito (el borrador, aún sin guardar). */
  text: string;
  /** Tamaño del textarea sin escalar (`useFitTextarea`). */
  contentSize: Size;
  /**
   * Cuánto mide en pantalla cada píxel del texto, como mucho: el mayor entre
   * el editor (`textEditingBox`) y el texto en el lienzo, de donde sale y
   * adonde vuelve. Así el dibujo se ve nítido también por el camino.
   */
  screenScale: number;
  /** Ancho máximo de un texto de ancho automático (`maxTextWidth`). */
  maxWidth: number;
}

/**
 * La caja del texto crece hasta el tamaño del textarea, para coincidir con el
 * borde del editor: el textarea mide como poco el tamaño de letra de ancho
 * (un texto vacío o de una letra) y su alto se redondea. Nunca se encoge: el
 * texto se repartiría en más líneas que en el textarea.
 */
const growToEditor = (
  text: KonvaText,
  gradient: Gradient | null,
  { width, height }: Size
) => {
  if (text.width() < width) text.width(width);
  if (text.height() < height) text.height(height);
  // El degradado se reparte en la caja: con la caja ya definitiva.
  applyTextFill(text, gradient);
};

/**
 * Dibuja con Konva, dentro de `hostRef`, el texto que se está escribiendo:
 * va debajo del textarea, que tiene las letras transparentes y solo pone el
 * cursor y la selección. Son los mismos nodos que dibujan el lienzo, la
 * exportación y la vista previa (`createTextLabel`), así que el degradado, el
 * contorno, la sombra y la caja se ven como al terminar. Sin girar, escalar
 * ni voltear: en el editor el texto se lee derecho.
 *
 * El dibujo sobresale de la caja `margin` píxeles por cada lado (lo que se
 * salen el contorno, la sombra y las letras): `hostRef` va desplazado eso
 * hacia arriba y hacia la izquierda. Si el texto se desplaza dentro del
 * textarea (no cabe a lo alto), el dibujo se desplaza con él.
 *
 * Devuelve `margin`, en píxeles del texto sin escalar.
 */
export const useTextEditorPaint = (
  hostRef: RefObject<HTMLDivElement | null>,
  textareaRef: RefObject<HTMLTextAreaElement | null>,
  { element, text, contentSize, screenScale, maxWidth }: PaintOptions
) => {
  const sceneRef = useRef<{ stage: Stage; layer: Layer } | null>(null);
  // Sin la fuente cargada se dibuja con la de reserva; al llegar, de nuevo.
  const isFontReady = useFontReady(element.fontId, element.fontWeight);
  const margin = editorPaintMargin(element);

  useLayoutEffect(
    function createScene() {
      const host = hostRef.current;
      if (!host) return;
      const stage = new Stage({ container: host, width: 0, height: 0 });
      // Sin eventos: es solo para mirar (los toques van al textarea).
      const layer = new Layer({ listening: false });
      stage.add(layer);
      sceneRef.current = { stage, layer };
      return () => {
        stage.destroy();
        sceneRef.current = null;
      };
    },
    [hostRef]
  );

  useLayoutEffect(
    function draw() {
      const scene = sceneRef.current;
      if (!scene) return;
      const { label, text: textNode } = createTextLabel(
        {
          ...element,
          text,
          x: margin,
          y: margin,
          rotation: 0,
          scale: 1,
          isFlipped: false,
        },
        maxWidth
      );
      growToEditor(textNode, element.gradient, contentSize);
      const size = {
        width: textNode.width() + 2 * margin,
        height: textNode.height() + 2 * margin,
      };
      const { stage, layer } = scene;
      layer.destroyChildren();
      layer.add(label);
      layer
        .getCanvas()
        .setPixelRatio(
          editorPaintPixelRatio(size, screenScale, window.devicePixelRatio)
        );
      stage.size(size);
      layer.draw();
    },
    [element, text, contentSize, screenScale, maxWidth, margin, isFontReady]
  );

  useLayoutEffect(
    function followScroll() {
      const textarea = textareaRef.current;
      const host = hostRef.current;
      if (!textarea || !host) return;
      const follow = () => {
        host.style.transform = `translateY(${-textarea.scrollTop}px)`;
      };
      follow();
      textarea.addEventListener("scroll", follow);
      return () => textarea.removeEventListener("scroll", follow);
    },
    [textareaRef, hostRef]
  );

  return margin;
};
