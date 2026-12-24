import { useEffect, useRef } from "react";
import { timeMotionKey } from "../../../../editor/elements/timeDate/timeDateMotion";
import type { DateElement, TimeElement } from "../../../../editor/model/types";
import { useTimeDateFonts } from "../../../../editor/stage/elementHooks";
import { paintStickerCentered } from "../../utils/paintSticker";
import styles from "./TimeDatePreview.module.css";

/**
 * La vista previa del panel: el sticker como queda, moviéndose si es una
 * hora «Animado». Lleva su propio reloj (con el panel abierto, el sticker del
 * lienzo se queda quieto) y solo repinta cuando cambia lo que se ve.
 */
const TimeDatePreview = ({
  element,
}: {
  element: TimeElement | DateElement;
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const areFontsSettled = useTimeDateFonts(element.whatTask);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !areFontsSettled) return;
    paintStickerCentered(canvas, ctx, element, 0);
    if (element.whatTask !== "time" || !element.isAnimated) return;
    let paintedKey = timeMotionKey(element, 0);
    let frame = requestAnimationFrame(function loop(now) {
      const seconds = now / 1000;
      const key = timeMotionKey(element, seconds);
      if (key !== paintedKey) {
        paintedKey = key;
        paintStickerCentered(canvas, ctx, element, seconds);
      }
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [element, areFontsSettled]);

  // Lo que muestra ya lo dicen los controles de al lado.
  return <canvas ref={canvasRef} className={styles.preview} aria-hidden />;
};

export default TimeDatePreview;
