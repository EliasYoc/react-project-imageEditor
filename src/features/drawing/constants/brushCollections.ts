import type { SegmentedItem } from "../../../components/ui/Segmented";
import type { BrushPresetId } from "../../../editor/model/types";

/** Los dos grupos de pinceles de dibujo de la biblioteca. */
export type BrushCollection = "basic" | "realistic";

export const BRUSH_COLLECTION_ITEMS: readonly SegmentedItem<BrushCollection>[] =
  [
    { value: "basic", label: "Básicos" },
    { value: "realistic", label: "Realistas" },
  ];

/**
 * Los pinceles de «Realistas»: imitan un material de verdad (el grafito y la
 * acuarela en el grano del papel, y el agua que la mezcla). Los demás
 * pinceles de dibujo van en «Básicos», y los borradores salen en los dos.
 */
const REALISTIC_BRUSHES: ReadonlySet<BrushPresetId> = new Set([
  "graphite",
  "watercolor",
  "wetWatercolor",
  "wetBlender",
]);

export const brushCollectionOf = (id: BrushPresetId): BrushCollection =>
  REALISTIC_BRUSHES.has(id) ? "realistic" : "basic";
