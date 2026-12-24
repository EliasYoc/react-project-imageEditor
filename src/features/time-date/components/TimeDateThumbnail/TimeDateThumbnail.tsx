import { useEffect, useRef } from "react";
import type { DateElement, TimeElement } from "../../../../editor/model/types";
import { useTimeDateFonts } from "../../../../editor/stage/elementHooks";
import { paintStickerCentered } from "../../utils/paintSticker";
import styles from "./TimeDateThumbnail.module.css";

/**
 * La card de un diseño en «Diseño»: `sticker` tal como sale en ella (ver
 * `StickerDesignPicker`). Es pequeña: se repinta entera cuando cambia.
 */
const TimeDateThumbnail = ({
  sticker,
}: {
  sticker: TimeElement | DateElement;
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const areFontsSettled = useTimeDateFonts(sticker.whatTask);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !areFontsSettled) return;
    paintStickerCentered(canvas, ctx, sticker, 0);
  }, [sticker, areFontsSettled]);

  return <canvas ref={canvasRef} className={styles.thumbnail} aria-hidden />;
};

export default TimeDateThumbnail;
