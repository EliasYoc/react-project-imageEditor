import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readPaperHeights } from "./paperImage";

// Uno pequeño en vez del generado de verdad (262 144 alturas): así los tests
// no dependen de lo que tarde en crearse.
const { GENERATED_PAPER } = vi.hoisted(() => ({
  GENERATED_PAPER: new Uint8Array([7, 8, 9]),
}));
vi.mock("./paperGrain", () => ({ getPaperGrain: () => GENERATED_PAPER }));
vi.mock("./paperImage", () => ({ readPaperHeights: vi.fn() }));

const REAL_PAPER = new Uint8Array([1, 2, 3]);

/** El módulo de nuevo, sin papeles descargados ni fijados. */
const loadPapers = async () => {
  vi.resetModules();
  return import("./grainPapers");
};

describe("el papel de los pinceles de grano", () => {
  beforeEach(() => {
    vi.mocked(readPaperHeights).mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("el documento usa el papel real si llegó antes del primer trazo", async () => {
    vi.mocked(readPaperHeights).mockResolvedValue(REAL_PAPER);
    const papers = await loadPapers();
    await papers.preloadPaper("graphite");
    expect(papers.getDocumentPaper("graphite")).toBe(REAL_PAPER);
    expect(papers.getPreviewPaper("graphite")).toBe(REAL_PAPER);
    // Una sola descarga, aunque se pida varias veces.
    await papers.preloadPaper("graphite");
    expect(readPaperHeights).toHaveBeenCalledTimes(1);
  });

  it("si el primer trazo llega antes, el documento sigue con el generado toda la sesión", async () => {
    type Heights = Awaited<ReturnType<typeof readPaperHeights>>;
    let arrive: (heights: Heights) => void = () => {};
    vi.mocked(readPaperHeights).mockReturnValue(
      new Promise<Heights>((resolve) => (arrive = resolve))
    );
    const papers = await loadPapers();
    const loading = papers.preloadPaper("graphite");
    expect(papers.getDocumentPaper("graphite")).toBe(GENERATED_PAPER);
    arrive(REAL_PAPER);
    await loading;
    expect(papers.getDocumentPaper("graphite")).toBe(GENERATED_PAPER);
    // La vista previa enseña el mismo papel que el lienzo.
    expect(papers.getPreviewPaper("graphite")).toBe(GENERATED_PAPER);
  });

  it("si la descarga falla, avisa, usa el generado y lo vuelve a intentar después", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(readPaperHeights).mockRejectedValueOnce(new Error("sin red"));
    const papers = await loadPapers();
    await papers.preloadPaper("graphite");
    expect(warn).toHaveBeenCalledOnce();
    expect(papers.getPreviewPaper("graphite")).toBe(GENERATED_PAPER);

    vi.mocked(readPaperHeights).mockResolvedValueOnce(REAL_PAPER);
    await papers.preloadPaper("graphite");
    expect(papers.getDocumentPaper("graphite")).toBe(REAL_PAPER);
  });
});
