import type {
  BrushPresetId,
  Rgba,
  StampShape,
  StrokePoint,
} from "../../model/types";

/**
 * Lo que el motor necesita de un trazo. `StrokeEntry` (el trazo del
 * documento) cumple esta forma; el motor no depende del resto del modelo.
 */
export interface BrushStroke {
  brush: BrushPresetId;
  color: Rgba;
  /** Diámetro en píxeles del documento. */
  size: number;
  /** Opacidad del trazo completo (0–1). */
  opacity: number;
  /** Semilla de la variación aleatoria: el trazo se repinta siempre igual. */
  seed: number;
  /**
   * Los puntos llevan presión: la de un lápiz o la simulada con la velocidad
   * (ver `StrokeEntry`). Sin ella, los pinceles usan su presión máxima.
   */
  hasPressure: boolean;
  /** Figura del pincel de formas (sin ella, círculos). */
  shape?: StampShape;
  /** Cubre todo el lienzo en vez de seguir `points` (botón «Rellenar»). */
  isFill?: boolean;
  points: StrokePoint[];
}
