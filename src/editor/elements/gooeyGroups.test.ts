import { describe, expect, it } from "vitest";
import { createImageElement, createTextElement } from "../model/factories";
import type { EditorElement, TextElement } from "../model/types";
import {
  MAX_GOOEY_GROUP_SIZE,
  gooeyDrawItems,
  type DrawItem,
} from "./gooeyGroups";

const text = (
  id: string,
  background: Partial<TextElement["background"]> = {}
): TextElement => {
  const element = createTextElement({
    id,
    zIndex: 0,
    position: { x: 0, y: 0 },
    fontSize: 40,
  });
  return {
    ...element,
    background: { ...element.background, isGooey: true, ...background },
  };
};

const image = (id: string) =>
  createImageElement({
    id,
    zIndex: 0,
    src: "blob:x",
    width: 10,
    height: 10,
    center: { x: 0, y: 0 },
    animation: "none",
  });

/** Los ids de cada cosa que se pinta: un grupo, como lista. */
const shape = (items: DrawItem[]) =>
  items.map((item) =>
    item.kind === "element"
      ? item.element.id
      : item.texts.map((element) => element.id)
  );

const itemsOf = (...elements: EditorElement[]) =>
  shape(gooeyDrawItems(elements));

describe("gooeyDrawItems", () => {
  it("junta los textos líquidos seguidos", () => {
    expect(itemsOf(text("a"), text("b"), text("c"))).toEqual([["a", "b", "c"]]);
  });

  it("una imagen en medio los separa", () => {
    expect(
      itemsOf(text("a"), text("b"), image("i"), text("c"), text("d"))
    ).toEqual([["a", "b"], "i", ["c", "d"]]);
  });

  it("un texto sin el efecto, o sin caja, los separa y va suelto", () => {
    expect(
      itemsOf(
        text("a"),
        text("plain", { isGooey: false }),
        text("b"),
        text("noBox", { isEnabled: false }),
        text("c")
      )
    ).toEqual(["a", "plain", "b", "noBox", "c"]);
  });

  it(`más de ${MAX_GOOEY_GROUP_SIZE} seguidos forman otro grupo`, () => {
    const texts = Array.from({ length: MAX_GOOEY_GROUP_SIZE + 2 }, (_, index) =>
      text(`t${index}`)
    );
    const items = gooeyDrawItems(texts);
    expect(items.map((item) => item.kind)).toEqual([
      "gooeyGroup",
      "gooeyGroup",
    ]);
    // Un trozo de uno solo iría suelto.
    expect(shape(gooeyDrawItems(texts.slice(0, -1))).at(-1)).toBe(
      `t${MAX_GOOEY_GROUP_SIZE}`
    );
  });
});
