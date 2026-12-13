import {
  useRef,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { meshToCss } from "../../../../editor/engine/fill/css";
import { rgbaToCss } from "../../../../editor/model/color";
import type {
  MeshBlob,
  MeshGradient,
  Point,
  Size,
} from "../../../../editor/model/types";
import styles from "./MeshPreview.module.css";

interface MeshPreviewProps {
  mesh: MeshGradient;
  /** Tamaño del documento (la vista previa tiene sus proporciones). */
  documentSize: Size;
  /** La mancha que se está editando (null: el color base). */
  selectedBlob: MeshBlob | null;
  onSelect: (id: string) => void;
  onMove: (id: string, center: Point) => void;
}

/** Distancia (px) a la que apretar todavía alcanza el punto de una mancha. */
const HIT_DISTANCE = 20;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const clampPoint = ({ x, y }: Point): Point => ({
  x: clamp01(x),
  y: clamp01(y),
});

/** Lo que se está arrastrando, y dónde se agarró respecto a su centro. */
interface Drag {
  id: string;
  offset: Point;
}

/**
 * Vista previa del degradado de manchas, con las proporciones del documento
 * y un punto por mancha. Apretar un punto lo elige y lo arrastra; apretar en
 * un hueco lleva ahí la mancha elegida (como el centro del radial). Con
 * teclado, las flechas mueven la elegida (Shift = pasos de 10 %).
 */
const MeshPreview = ({
  mesh,
  documentSize,
  selectedBlob,
  onSelect,
  onMove,
}: MeshPreviewProps) => {
  const previewRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const longSide = Math.max(documentSize.width, documentSize.height);

  /** Punto del puntero en proporción de la vista previa (sin limitar). */
  const pointerPoint = (
    event: ReactPointerEvent<HTMLDivElement>,
    rect: DOMRect
  ): Point => ({
    x: (event.clientX - rect.left) / rect.width,
    y: (event.clientY - rect.top) / rect.height,
  });

  /** La mancha cuyo punto queda más cerca del puntero, si lo alcanza. */
  const blobAt = (point: Point, rect: DOMRect) => {
    let nearest: MeshBlob | null = null;
    let nearestDistance = HIT_DISTANCE;
    // De arriba abajo: si dos puntos se tapan, gana el que se ve encima.
    for (const blob of [...mesh.blobs].reverse()) {
      const distance = Math.hypot(
        (blob.center.x - point.x) * rect.width,
        (blob.center.y - point.y) * rect.height
      );
      if (distance < nearestDistance) {
        nearest = blob;
        nearestDistance = distance;
      }
    }
    return nearest;
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = previewRef.current?.getBoundingClientRect();
    if (!rect?.width || !rect.height) return;
    const point = pointerPoint(event, rect);
    const hit = blobAt(point, rect);
    const target = hit ?? selectedBlob;
    if (!target) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    if (hit) {
      // Agarrada por donde se apretó: no salta al puntero.
      onSelect(hit.id);
      dragRef.current = {
        id: hit.id,
        offset: { x: hit.center.x - point.x, y: hit.center.y - point.y },
      };
    } else {
      dragRef.current = { id: target.id, offset: { x: 0, y: 0 } };
      onMove(target.id, clampPoint(point));
    }
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const rect = previewRef.current?.getBoundingClientRect();
    if (!drag || !rect?.width || !rect.height) return;
    const point = pointerPoint(event, rect);
    onMove(
      drag.id,
      clampPoint({ x: point.x + drag.offset.x, y: point.y + drag.offset.y })
    );
  };

  const stopDragging = () => {
    dragRef.current = null;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!selectedBlob) return;
    const step = event.shiftKey ? 0.1 : 0.01;
    const { x, y } = selectedBlob.center;
    const moves: Record<string, Point> = {
      ArrowLeft: { x: x - step, y },
      ArrowRight: { x: x + step, y },
      ArrowUp: { x, y: y - step },
      ArrowDown: { x, y: y + step },
    };
    const next = moves[event.key];
    if (!next) return;
    event.preventDefault();
    onMove(selectedBlob.id, clampPoint(next));
  };

  const position = ({ center }: MeshBlob) => ({
    left: `${center.x * 100}%`,
    top: `${center.y * 100}%`,
  });

  return (
    <div
      ref={previewRef}
      className={styles.preview}
      style={{
        aspectRatio: `${documentSize.width} / ${documentSize.height}`,
        backgroundImage: meshToCss(mesh, documentSize),
      }}
      tabIndex={0}
      aria-label="Posición de las manchas (arrastra o usa las flechas)"
      data-portrait={documentSize.height > documentSize.width || undefined}
      data-landscape={documentSize.width > documentSize.height || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={stopDragging}
      onPointerCancel={stopDragging}
      onKeyDown={onKeyDown}
    >
      {selectedBlob && (
        // El círculo del tamaño, recortado a la vista previa.
        <span className={styles.sizeClip} aria-hidden="true">
          <span
            className={styles.sizeRing}
            style={{
              ...position(selectedBlob),
              width: `${((2 * selectedBlob.size * longSide) / documentSize.width) * 100}%`,
            }}
          />
        </span>
      )}
      {mesh.blobs.map((blob) => (
        <span
          key={blob.id}
          className={styles.marker}
          style={{
            ...position(blob),
            backgroundColor: rgbaToCss({ ...blob.color, a: 1 }),
          }}
          data-selected={blob.id === selectedBlob?.id || undefined}
          aria-hidden="true"
        />
      ))}
    </div>
  );
};

export default MeshPreview;
