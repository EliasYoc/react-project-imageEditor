import type { Point } from "../../model/types";
import type { SpinePoint } from "./inkSpine";

/** Lo que hace falta de un canvas para rellenar contornos. */
export type InkContext = Pick<
  CanvasRenderingContext2D,
  | "beginPath"
  | "moveTo"
  | "lineTo"
  | "quadraticCurveTo"
  | "closePath"
  | "fill"
  | "fillStyle"
>;

/**
 * Una punta de tinta: de qué forma es la zona que barre al recorrer el eje. El
 * eje se parte en trozos y cada trozo tiene su contorno; juntos cubren el
 * trazo.
 */
export interface InkTip {
  /** Si en `end` acaba un trozo, viniendo de `before` y siguiendo a `next`. */
  endsPiece(before: SpinePoint, end: SpinePoint, next: SpinePoint): boolean;
  outline(piece: readonly SpinePoint[]): Point[];
  fill(ctx: InkContext, outlines: readonly (readonly Point[])[]): void;
}
