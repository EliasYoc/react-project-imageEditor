import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeMeasureTextBox } from "../../../test/fakeTextMeasure";
import { NO_INSETS } from "../../engine/viewport";
import type { TextElement } from "../../model/types";
import { createInitialState, editorStore } from "../../store/editorStore";
import { selectElements } from "../../store/selectors";
import { removeSelectedElement } from "../selectedElementActions";
import TextEditingControls from "./TextEditingControls";
import { useTextDraft } from "./textDraftStore";
import TextEditorOverlay from "./TextEditorOverlay";
import { viewStore } from "../viewStore";

// Konva no puede crear un lienzo en jsdom: el editor se prueba sin el dibujo
// del texto (lo que dibuja se comprueba en el e2e).
vi.mock("./useTextEditorPaint", () => ({ useTextEditorPaint: () => 0 }));
vi.mock("../../elements/textMeasure", () => ({
  measureTextBox: fakeMeasureTextBox,
}));

const element = (id: string) =>
  selectElements(editorStore.getState()).find(
    (candidate) => candidate.id === id
  ) as TextElement;

const textarea = () =>
  screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Texto" });

beforeEach(() => {
  editorStore.setState({ ...createInitialState(), mode: "text" });
  // Un lienzo de 400 × 800 con el documento a media escala y sin desplazar.
  viewStore.setState({
    stageSize: { width: 400, height: 800 },
    insets: NO_INSETS,
    view: { x: 0, y: 0, scale: 0.5 },
  });
});

describe("TextEditorOverlay: ancho máximo", () => {
  afterEach(() => vi.restoreAllMocks());

  /**
   * jsdom no mide: se simula lo que ocuparía el texto escrito en una línea
   * (sin márgenes: el editor los mide aparte y suma los dos).
   */
  const typeTextOfWidth = (contentWidth: number) => {
    vi.spyOn(Element.prototype, "scrollWidth", "get").mockReturnValue(
      contentWidth
    );
    const { addText, startTextEditing } = editorStore.getState();
    startTextEditing(addText({ x: 0, y: 0 }, 100));
    render(<TextEditorOverlay />);
  };

  // El lienzo por defecto mide 1440 de ancho: el máximo es 1296.
  it("un texto que cabe mide lo que ocupa más sus márgenes, sin repartirse en líneas", () => {
    typeTextOfWidth(500);
    // Margen de la caja de fondo (activada por defecto): el 30 % de su
    // tamaño (100), a cada lado.
    expect(textarea().style.width).toBe("560px");
    expect(textarea().style.whiteSpace).toBe("");
  });

  it("un texto más ancho que el 90 % del lienzo se limita a él y se reparte en líneas", () => {
    typeTextOfWidth(3000);
    expect(textarea().style.width).toBe("1296px");
    expect(textarea().style.whiteSpace).toBe("pre-wrap");
  });

  it("un texto con ancho fijado conserva el suyo, aunque pase del máximo", () => {
    const { addText, editElement, startTextEditing } = editorStore.getState();
    const id = addText({ x: 0, y: 0 }, 100);
    editElement(id, { text: "Hola", width: 2000 });
    startTextEditing(id);
    render(<TextEditorOverlay />);
    expect(textarea().style.width).toBe("2000px");
  });
});

describe("TextEditorOverlay", () => {
  it("al editar un texto que ya existe, el cursor queda al final y no se selecciona nada", () => {
    const { addText, editElement, startTextEditing } = editorStore.getState();
    const id = addText({ x: 0, y: 0 }, 100);
    editElement(id, { text: "Hola mundo" });
    startTextEditing(id);

    render(<TextEditorOverlay />);
    expect(textarea()).toHaveFocus();
    expect(textarea().selectionStart).toBe("Hola mundo".length);
    expect(textarea().selectionEnd).toBe("Hola mundo".length);
  });

  it("un texto nuevo queda donde se escribió: en el sitio del editor, no donde se creó", async () => {
    const { addText, startTextEditing } = editorStore.getState();
    const id = addText({ x: 500, y: 500 }, 100);
    startTextEditing(id);

    render(<TextEditorOverlay />);
    await userEvent.type(textarea(), "Hola");
    await userEvent.keyboard("{Control>}{Enter}{/Control}");

    // El editor está centrado (x = 200 en pantalla) y a un 40 % del alto (y =
    // 320); en el documento, con la vista a media escala, es (400, 640). En
    // jsdom el editor no mide ancho, así que no se resta su mitad.
    expect(element(id)).toMatchObject({ text: "Hola", x: 400, y: 640 });
  });

  it("deshacer hasta antes de crear el texto cierra el editor, y rehacer lo trae con lo escrito", async () => {
    const { addText, startTextEditing, undo, redo } = editorStore.getState();
    const id = addText({ x: 500, y: 500 }, 100);
    startTextEditing(id);
    render(<TextEditorOverlay />);
    await userEvent.type(textarea(), "Hola");

    act(undo);
    expect(screen.queryByRole("textbox")).toBeNull();
    act(redo);
    expect(element(id).text).toBe("Hola");
  });

  it("un texto que ya existía vuelve a su sitio, con su giro, al terminar de editarlo", async () => {
    const { addText, editElement, startTextEditing } = editorStore.getState();
    const id = addText({ x: 500, y: 500 }, 100);
    editElement(id, { text: "Hola", rotation: 30 });
    startTextEditing(id);

    render(<TextEditorOverlay />);
    await userEvent.type(textarea(), " mundo");
    await userEvent.keyboard("{Control>}{Enter}{/Control}");

    expect(element(id)).toMatchObject({
      text: "Hola mundo",
      x: 500,
      y: 500,
      rotation: 30,
    });
  });
});

describe("TextEditorOverlay: los controles del texto", () => {
  it("usarlos no termina la edición (ni Supr borra el texto); tocar fuera, sí", async () => {
    const { addText, editElement, startTextEditing } = editorStore.getState();
    const id = addText({ x: 0, y: 0 }, 100);
    editElement(id, { text: "Hola" });
    startTextEditing(id);
    render(
      <>
        <TextEditorOverlay />
        <TextEditingControls>
          <button type="button">Grosor</button>
          <input aria-label="Tamaño" />
        </TextEditingControls>
        <button type="button">Fuera</button>
      </>
    );

    // Pulsar un botón de los controles no le quita el foco al editor.
    await userEvent.click(screen.getByRole("button", { name: "Grosor" }));
    expect(textarea()).toHaveFocus();
    await userEvent.type(textarea(), " mundo");

    // Un control que se lleva el foco (como el slider) tampoco la termina, y
    // ahí Supr no borra el texto que se escribe.
    act(() => screen.getByRole("textbox", { name: "Tamaño" }).focus());
    removeSelectedElement();
    expect(editorStore.getState().editingTextId).toBe(id);

    await userEvent.click(screen.getByRole("button", { name: "Fuera" }));
    expect(editorStore.getState().editingTextId).toBeNull();
    expect(element(id).text).toBe("Hola mundo");
  });
});

describe("TextEditorOverlay: lo escrito", () => {
  /** Muestra lo escrito en el texto `id`, como la vista previa del panel. */
  const DraftProbe = ({ id }: { id: string }) => (
    <output aria-label="Borrador">{useTextDraft(id)}</output>
  );

  it("mientras se escribe, lo escrito se ve fuera del editor; al terminar se quita", async () => {
    const { addText, editElement, startTextEditing } = editorStore.getState();
    const id = addText({ x: 0, y: 0 }, 100);
    editElement(id, { text: "Hola" });
    startTextEditing(id);
    render(
      <>
        <TextEditorOverlay />
        <DraftProbe id={id} />
      </>
    );
    const draft = screen.getByRole("status", { name: "Borrador" });

    await userEvent.type(textarea(), " mundo");
    expect(draft).toHaveTextContent("Hola mundo");
    expect(element(id).text).toBe("Hola");

    await userEvent.keyboard("{Control>}{Enter}{/Control}");
    expect(draft).toBeEmptyDOMElement();
    expect(element(id).text).toBe("Hola mundo");
  });
});
