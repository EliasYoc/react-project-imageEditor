import {
  getBrushPaper,
  preloadPaper,
} from "../../../editor/engine/brushes/grainPapers";
import type { BrushPresetId } from "../../../editor/model/types";
import { editorStore } from "../../../editor/store/editorStore";
import { restoreWaveform } from "../../audio";
import { drawingSaver } from "./drawingSaver";
import { readDrawing, readEntries, readFiles } from "./drawingStorage";
import {
  entryNumbersIn,
  fileNumbersIn,
  restoreDrawing,
} from "./restoreDrawing";
import type { SavedDrawing, SavedEntry } from "./savedDrawing";

/**
 * Descarga los papeles de los pinceles del dibujo. El papel de un pincel se
 * fija con su primer trazo (`getDocumentPaper`): si aún no hubiera llegado,
 * los trazos saldrían con otro grano y el dibujo no se vería como se dejó.
 */
const loadPapers = async (
  { brush }: SavedDrawing,
  entries: ReadonlyMap<number, SavedEntry>
) => {
  const brushes = new Set<BrushPresetId>([brush.presetId]);
  for (const entry of entries.values()) {
    if (entry.whatTask === "stroke") brushes.add(entry.brush);
  }
  await Promise.all(
    [...brushes].map((id) => {
      const paper = getBrushPaper(id);
      return paper && preloadPaper(paper);
    })
  );
};

/** Abre el dibujo guardado `id` en el editor, donde se dejó. */
export const openSavedDrawing = async (id: string) => {
  const saved = await readDrawing(id);
  if (!saved) throw new Error("El dibujo guardado ya no está");
  const { drawing } = saved;
  const entries = await readEntries(id, entryNumbersIn(drawing));
  const files = await readFiles(id, fileNumbersIn(drawing, entries));
  const [{ document, recorder }] = await Promise.all([
    restoreDrawing(drawing, entries, files),
    loadPapers(drawing, entries),
  ]);

  // El lienzo repinta el fotograma al terminar de saltar (ver `videoFrames`).
  const { video } = document.photo;
  if (video) video.element.currentTime = drawing.videoSeconds;

  drawingSaver.adopt(id, recorder);
  editorStore.getState().restoreDocument({ documentId: id, ...document });
  if (document.audio) void restoreWaveform(document.audio);
};
