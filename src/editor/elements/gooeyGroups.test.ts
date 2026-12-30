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
    background: {
      ...element.background,
      isEnabled: true,
      isGooey: true,
      ...background,
    },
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

/** Cada cosa que se pinta: su id y, si se funde, los ids de su grupo. */
const shape = (items: DrawItem[]) =>
  items.map((item) =>
    item.kind === "element"
      ? item.element.id
      : [item.text.id, item.group.map((element) => element.id)]
  );

const itemsOf = (...elements: EditorElement[]) =>
  shape(gooeyDrawItems(elements));

describe("gooeyDrawItems", () => {
  it("funde todos los textos con el efecto, aunque haya otros elementos entre ellos, y cada uno sigue en su sitio", () => {
    const group = ["a", "b", "c"];
    expect(
      itemsOf(
        text("a"),
        text("plain", { isGooey: false }),
        image("i"),
        text("b"),
        text("noBox", { isEnabled: false }),
        text("c")
      )
    ).toEqual([
      ["a", group],
      "plain",
      "i",
      ["b", group],
      "noBox",
      ["c", group],
    ]);
    // El mismo grupo para todos: la escena se calcula una vez.
    const groups = gooeyDrawItems([text("a"), image("i"), text("b")]).flatMap(
      (item) => (item.kind === "gooeyText" ? [item.group] : [])
    );
    expect(groups[0]).toBe(groups[1]);
  });

  it("un solo texto con el efecto se pinta suelto", () => {
    expect(itemsOf(text("a"), image("i"))).toEqual(["a", "i"]);
  });

  it(`más de ${MAX_GOOEY_GROUP_SIZE} forman otro grupo, por orden de capas`, () => {
    const texts = Array.from({ length: MAX_GOOEY_GROUP_SIZE + 2 }, (_, index) =>
      text(`t${index}`)
    );
    const sizes = gooeyDrawItems(texts).map((item) =>
      item.kind === "gooeyText" ? item.group.length : 1
    );
    expect(sizes).toEqual([
      ...Array(MAX_GOOEY_GROUP_SIZE).fill(MAX_GOOEY_GROUP_SIZE),
      2,
      2,
    ]);
    // Un trozo de uno solo iría suelto.
    expect(shape(gooeyDrawItems(texts.slice(0, -1))).at(-1)).toBe(
      `t${MAX_GOOEY_GROUP_SIZE}`
    );
  });
});
