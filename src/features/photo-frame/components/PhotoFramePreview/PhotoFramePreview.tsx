import {
  useEffect,
  useRef,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { PHOTO_FRAME_PAINTERS } from "../../../../editor/elements/photoFrame/drawPhotoFrame";
import type {
  PhotoCrop,
  PhotoFrameElement,
  Point,
  Size,
} from "../../../../editor/model/types";
import { usePhotoFrameFonts } from "../../../../editor/stage/elementHooks";
import { PHOTO_FRAME_TEXTS } from "../../constants/photoFrameTexts";
import { editFrameCrop } from "../../utils/editFrameCrop";
import { movedCrop } from "../../utils/movedCrop";
import {
  centeredFrameScale,
  paintFrameCentered,
} from "../../utils/paintFrameCentered";
import styles from "./PhotoFramePreview.module.css";

/** Lo que ocupa el marco de la vista previa. */
const FRAME_SHARE = 0.94;
/** Lo que mueve la foto una flecha, en píxeles de pantalla (con Mayús, 10 veces más). */
const KEY_STEP = 2;

const DIRECTIONS: Partial<Record<string, Point>> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

interface PhotoFramePreviewProps {
  frame: PhotoFrameElement;
  photo: HTMLCanvasElement | null;
  /** Las medidas de la foto entera; null: aún no se puede mover. */
  photoSize: Size | null;
}

/**
 * La vista previa del panel: el marco como queda. Arrastrar sobre ella mueve
 * la foto dentro del marco; con el teclado, las flechas.
 */
const PhotoFramePreview = ({
  frame,
  photo,
  photoSize,
}: PhotoFramePreviewProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    start: Point;
    crop: PhotoCrop;
  } | null>(null);
  const areFontsSettled = usePhotoFrameFonts(frame.design);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !photo || !areFontsSettled) return;
    paintFrameCentered(canvas, frame, photo, FRAME_SHARE);
  }, [frame, photo, areFontsSettled]);

  /** Mueve la foto `delta` píxeles de pantalla desde donde la dejaba `crop`. */
  const movePhoto = (crop: PhotoCrop, delta: Point) => {
    const side = canvasRef.current?.clientWidth;
    if (!side || !photoSize) return;
    const shownSide =
      PHOTO_FRAME_PAINTERS[frame.design].photoSide *
      centeredFrameScale(frame.design, side, FRAME_SHARE);
    editFrameCrop(frame, movedCrop(crop, photoSize, shownSide, delta));
  };

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || dragRef.current) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      start: { x: event.clientX, y: event.clientY },
      crop: frame.crop,
    };
  };

  const drag = (event: PointerEvent<HTMLDivElement>) => {
    const current = dragRef.current;
    if (current?.pointerId !== event.pointerId) return;
    movePhoto(current.crop, {
      x: event.clientX - current.start.x,
      y: event.clientY - current.start.y,
    });
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  };

  const moveWithKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    const direction = DIRECTIONS[event.key];
    if (!direction) return;
    event.preventDefault();
    const step = event.shiftKey ? KEY_STEP * 10 : KEY_STEP;
    movePhoto(frame.crop, { x: direction.x * step, y: direction.y * step });
  };

  return (
    <div
      className={styles.preview}
      // Es un control de dos ejes: el lector de pantalla le deja las flechas.
      role="application"
      tabIndex={0}
      aria-label={PHOTO_FRAME_TEXTS.movePhoto}
      onPointerDown={startDrag}
      onPointerMove={drag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={moveWithKeys}
    >
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden />
    </div>
  );
};

export default PhotoFramePreview;
