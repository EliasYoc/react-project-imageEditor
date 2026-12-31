import { useEffect, useState } from "react";
import {
  contrastingBlackOrWhite,
  WHITE,
} from "../../../editor/elements/boxTextColor";
import { luminanceAround } from "../../../editor/stage/readableColorAt";
import { editorStore, useEditorStore } from "../../../editor/store/editorStore";
import { selectVideo } from "../../../editor/store/selectors";

/**
 * Cuánto se espera sin cambios antes de volver a mirar el documento: al
 * arrastrar un ajuste (p. ej. un color del fondo) hay un cambio por frame.
 */
const SETTLE_MS = 300;

export type GridTone = "black" | "white";

/** Negra, o blanca si lo que se ve en todo el documento es oscuro. */
const measureTone = (): GridTone => {
  const { canvasSize } = editorStore.getState();
  const center = { x: canvasSize.width / 2, y: canvasSize.height / 2 };
  const luminance = luminanceAround(center, canvasSize);
  if (luminance === null) return "black";
  return contrastingBlackOrWhite(luminance) === WHITE ? "white" : "black";
};

/**
 * El color de la cuadrícula. Se vuelve a mirar al cambiar el documento y, en
 * un video, al pararlo o al saltar a otro momento: mientras se reproduce no,
 * porque parpadearía.
 */
export const useGridTone = (): GridTone => {
  const [tone, setTone] = useState(measureTone);
  const video = useEditorStore(selectVideo);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const measureSoon = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setTone(measureTone()), SETTLE_MS);
    };
    // Al abrir otro documento, el lienzo aún no lo había pintado.
    measureSoon();
    const unsubscribe = editorStore.subscribe((state, previous) => {
      if (
        state.log !== previous.log ||
        state.backdrop !== previous.backdrop ||
        state.photo !== previous.photo ||
        state.canvasSize !== previous.canvasSize
      ) {
        measureSoon();
      }
    });

    const element = video?.element;
    const onSeeked = () => {
      // Al repetirse en bucle también salta, al principio.
      if (element?.paused) measureSoon();
    };
    element?.addEventListener("pause", measureSoon);
    element?.addEventListener("seeked", onSeeked);
    return () => {
      clearTimeout(timer);
      unsubscribe();
      element?.removeEventListener("pause", measureSoon);
      element?.removeEventListener("seeked", onSeeked);
    };
  }, [video]);

  return tone;
};
