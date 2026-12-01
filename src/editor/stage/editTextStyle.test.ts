import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeMeasureTextBox } from "../../test/fakeTextMeasure";
import { ensureFont, isFontReady } from "../elements/fontLoader";
import type { TextElement } from "../model/types";
import { createInitialState, editorStore } from "../store/editorStore";
import { selectSelectedText } from "../store/selectors";
import { editTextStyle, setTextBoxMeasurer } from "./editTextStyle";

vi.mock("../elements/fontLoader", () => ({
  isFontReady: vi.fn(() => true),
  ensureFont: vi.fn(() => Promise.resolve(true)),
}));

const text = () => selectSelectedText(editorStore.getState()) as TextElement;

/** Centro de la caja del texto en el documento (gira y escala alrededor de x, y). */
const centerOf = (element: TextElement) => {
  const { width, height } = fakeMeasureTextBox(element);
  const angle = (element.rotation * Math.PI) / 180;
  const halfWidth = (width / 2) * element.scale;
  const halfHeight = (height / 2) * element.scale;
  return {
    x: element.x + halfWidth * Math.cos(angle) - halfHeight * Math.sin(angle),
    y: element.y + halfWidth * Math.sin(angle) + halfHeight * Math.cos(angle),
  };
};

const expectSameCenter = (
  after: TextElement,
  before: { x: number; y: number }
) => {
  const center = centerOf(after);
  expect(center.x).toBeCloseTo(before.x);
  expect(center.y).toBeCloseTo(before.y);
};

beforeEach(() => {
  // Konva no puede medir texto en jsdom: una medición de mentira.
  setTextBoxMeasurer(fakeMeasureTextBox);
  vi.mocked(isFontReady).mockReturnValue(true);
  vi.mocked(ensureFont).mockResolvedValue(true);
  editorStore.setState({ ...createInitialState(), mode: "text" });
  const id = editorStore.getState().addText({ x: 300, y: 200 }, 100);
  editorStore.getState().editElement(id, { text: "Hola" });
});

describe("editTextStyle", () => {
  it("cambia el tamaño de letra y su centro no se mueve", () => {
    const before = centerOf(text());
    editTextStyle(text().id, { fontSize: 220 });

    expect(text().fontSize).toBe(220);
    expectSameCenter(text(), before);
    // Creció hacia los dos lados: la esquina se movió hacia arriba y a la izquierda.
    expect(text().x).toBeLessThan(300);
    expect(text().y).toBeLessThan(200);
  });

  it("al alargar o acortar el texto por el grosor, el centro tampoco se mueve", () => {
    const before = centerOf(text());
    editTextStyle(text().id, { fontWeight: 900 });
    expect(text().fontWeight).toBe(900);
    expectSameCenter(text(), before);

    editTextStyle(text().id, { fontWeight: 500 });
    expect(text().fontWeight).toBe(500);
    expectSameCenter(text(), before);
  });

  it("el margen de la caja de fondo, y activarla o quitarla, tampoco mueven el centro", () => {
    const before = centerOf(text());
    const { background } = text();
    editTextStyle(text().id, { background: { ...background, padding: 0.8 } });
    expect(text().background.padding).toBe(0.8);
    expectSameCenter(text(), before);

    // Sin caja, el margen es el del texto suelto (más pequeño que el de la caja).
    editTextStyle(text().id, {
      background: { ...text().background, isEnabled: false },
    });
    expect(text().background.isEnabled).toBe(false);
    expectSameCenter(text(), before);

    editTextStyle(text().id, {
      background: { ...text().background, isEnabled: true, padding: 0.05 },
    });
    expectSameCenter(text(), before);
  });

  it("girado y escalado, el centro tampoco se mueve", () => {
    editorStore.getState().editElement(text().id, { rotation: 35, scale: 1.4 });
    const before = centerOf(text());
    editTextStyle(text().id, { fontSize: 40 });
    expectSameCenter(text(), before);
    editTextStyle(text().id, { fontSize: 260 });
    expectSameCenter(text(), before);
  });

  it("el estilo y la posición van en un solo paso del historial", () => {
    const pastBefore = editorStore.getState().past.length;
    editTextStyle(text().id, { fontWeight: 900 });
    expect(editorStore.getState().past.length).toBe(pastBefore + 1);

    editorStore.getState().undo();
    expect(text()).toMatchObject({ fontWeight: 500, x: 300, y: 200 });
  });

  it("los pasos del slider (misma mergeKey) son uno solo y acaban con el mismo centro", () => {
    const before = centerOf(text());
    const pastBefore = editorStore.getState().past.length;
    for (const fontSize of [120, 150, 190, 90]) {
      editTextStyle(text().id, { fontSize }, `fontSize:${text().id}`);
    }
    expect(text().fontSize).toBe(90);
    expectSameCenter(text(), before);
    expect(editorStore.getState().past.length).toBe(pastBefore + 1);

    editorStore.getState().undo();
    expect(text()).toMatchObject({ fontSize: 100, x: 300, y: 200 });
  });

  it("si la fuente aún no está cargada, espera a que lo esté antes de medir y cambiar", async () => {
    vi.mocked(isFontReady).mockReturnValue(false);
    let finishDownload: (ready: boolean) => void = () => {};
    vi.mocked(ensureFont).mockReturnValue(
      new Promise((resolve) => (finishDownload = resolve))
    );
    const before = centerOf(text());

    editTextStyle(text().id, { fontId: "pacifico", fontWeight: 900 });
    expect(ensureFont).toHaveBeenCalledWith("pacifico", 900);
    expect(text()).toMatchObject({ fontId: "normal", fontWeight: 500 });

    finishDownload(true);
    await vi.waitFor(() => expect(text().fontId).toBe("pacifico"));
    expect(text().fontWeight).toBe(900);
    expectSameCenter(text(), before);
  });

  it("sin medición registrada falla a la vista, sin dejar el texto a medias", () => {
    setTextBoxMeasurer(null);
    expect(() => editTextStyle(text().id, { fontWeight: 900 })).toThrow(
      /setTextBoxMeasurer/
    );
    expect(text().fontWeight).toBe(500);
  });

  it("si el texto se elimina mientras se descarga la fuente, no pasa nada", async () => {
    vi.mocked(isFontReady).mockReturnValue(false);
    let finishDownload: (ready: boolean) => void = () => {};
    vi.mocked(ensureFont).mockReturnValue(
      new Promise((resolve) => (finishDownload = resolve))
    );
    const { id } = text();

    editTextStyle(id, { fontId: "pacifico" });
    editorStore.getState().removeElement(id);
    const logBefore = editorStore.getState().log;
    finishDownload(true);
    await Promise.resolve();
    await Promise.resolve();

    expect(editorStore.getState().log).toBe(logBefore);
  });
});
