import { beforeEach, expect, it, vi } from "vitest";
import { fakeMeasureTextBox } from "../../../test/fakeTextMeasure";
import type { TextElement } from "../../model/types";
import { createInitialState, editorStore } from "../../store/editorStore";
import { selectElements } from "../../store/selectors";
import { saveNewText } from "./saveNewText";

// Konva no puede medir texto en jsdom.
vi.mock("../../elements/textMeasure", () => ({
  measureTextBox: fakeMeasureTextBox,
}));

const state = () => editorStore.getState();
const text = () => selectElements(state())[0] as TextElement;
const centerX = () => text().x + fakeMeasureTextBox(text()).width / 2;

beforeEach(() => editorStore.setState(createInitialState()));

it("deshacer un texto nuevo quita su estilo y luego el texto: nunca lo deja vacío ni lo mueve", () => {
  const id = state().addText({ x: 0, y: 0 }, 100);
  state().editElement(id, { fontWeight: 700 });
  saveNewText(text(), "Hola", { x: 300, y: 200 });
  expect(text()).toMatchObject({ text: "Hola", x: 300, y: 200 });
  const center = centerX();

  state().undo();
  // En «Normal» es más estrecho: la esquina cambia, el centro no.
  expect(text()).toMatchObject({ text: "Hola", y: 200 });
  expect(text().fontWeight).not.toBe(700);
  expect(text().x).toBeGreaterThan(300);
  expect(centerX()).toBeCloseTo(center);

  state().undo();
  expect(selectElements(state())).toHaveLength(0);
  expect(state().past).toHaveLength(0);

  state().redo();
  expect(text().text).toBe("Hola");
});
