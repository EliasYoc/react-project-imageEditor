import type { BrushPresetId } from "../../model/types";
import { getPaperGrain } from "./paperGrain";
import { readPaperHeights } from "./paperImage";
import graphitePaperUrl from "./papers/graphite-paper.webp?url";
import { BRUSH_PRESETS, getBrushPreset } from "./presets";

/**
 * El papel de cada pincel de grano: el generado (`paperGrain.ts`) o el
 * relieve de un papel de verdad, que se descarga la primera vez que hace
 * falta (unos 155 kB; después queda en la caché del service worker).
 */
export type PaperName = "generated" | "graphite" | "watercolor";

type RealPaperName = Exclude<PaperName, "generated">;

/**
 * Papeles que solo valen para desarrollo: no están en git (`papers/dev/`
 * está en .gitignore), así que no llegan a GitHub ni a Vercel. Si falta el
 * archivo, el pincel se pinta con el papel generado.
 *
 * El de la acuarela es, de momento, una textura de TilingTextures, que no
 * permite repartir el archivo: hay que cambiarlo antes de publicar el pincel
 * (ver PENDIENTES.md).
 */
const DEVELOPMENT_PAPERS = import.meta.glob<string>("./papers/dev/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

/** Dónde está cada papel de verdad; undefined si no está (ver arriba). */
const PAPER_URLS: Record<RealPaperName, string | undefined> = {
  graphite: graphitePaperUrl,
  watercolor: DEVELOPMENT_PAPERS["./papers/dev/watercolor-paper.webp"],
};

/** Las descargas en curso o terminadas. */
const downloads = new Map<RealPaperName, Promise<void>>();
/** Los papeles de verdad que ya llegaron. */
const downloaded = new Map<RealPaperName, Uint8Array>();
/**
 * El papel con que se pinta el documento, que se fija con su primer trazo:
 * si cambiara después, los trazos ya hechos saldrían distintos al
 * repintarlos o al exportar.
 */
const fixedPapers = new Map<PaperName, Uint8Array>();

const download = (name: RealPaperName, url: string) =>
  readPaperHeights(url).then(
    (heights) => {
      downloaded.set(name, heights);
    },
    (error: unknown) => {
      // Sin conexión la primera vez, por ejemplo: se pinta con el generado,
      // y se vuelve a intentar la próxima vez que se pida.
      downloads.delete(name);
      console.warn(
        `No se pudo cargar el papel «${name}»: se usa el generado.`,
        error
      );
    }
  );

/**
 * Empieza a descargar el papel `name`, si es de verdad y no se había pedido.
 * Se resuelve cuando llega o cuando falla (entonces se pinta con el
 * generado); nunca se rechaza.
 */
export const preloadPaper = (name: PaperName): Promise<void> => {
  if (name === "generated") return Promise.resolve();
  const url = PAPER_URLS[name];
  if (!url) return Promise.resolve();
  let pending = downloads.get(name);
  if (!pending) {
    pending = download(name, url);
    downloads.set(name, pending);
  }
  return pending;
};

/** El papel de un pincel; undefined si no es de grano. */
export const getBrushPaper = (presetId: BrushPresetId) => {
  const preset = getBrushPreset(presetId);
  return preset.engine === "grain" ? preset.paper : undefined;
};

/** Empieza a descargar los papeles de todos los pinceles de grano. */
export const preloadBrushPapers = () => {
  for (const preset of Object.values(BRUSH_PRESETS)) {
    if (preset.engine === "grain") void preloadPaper(preset.paper);
  }
};

/** El de verdad si ya llegó; si no, el generado. */
const getAvailablePaper = (name: PaperName) =>
  (name === "generated" ? undefined : downloaded.get(name)) ?? getPaperGrain();

/**
 * Las alturas del papel con que se pintan los trazos del documento. La
 * primera vez se fija el que haya en ese momento, y no cambia en toda la
 * sesión.
 */
export const getDocumentPaper = (name: PaperName) => {
  let paper = fixedPapers.get(name);
  if (!paper) {
    paper = getAvailablePaper(name);
    fixedPapers.set(name, paper);
  }
  return paper;
};

/**
 * Las de las vistas previas: el mismo papel que el documento si ya se fijó;
 * si no, el que haya, sin fijarlo.
 */
export const getPreviewPaper = (name: PaperName) =>
  fixedPapers.get(name) ?? getAvailablePaper(name);
