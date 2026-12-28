import { describe, expect, it } from "vitest";
import { splitEmojis } from "./emojiFill";

const emojisOf = (line: string) =>
  splitEmojis(line)
    .filter((run) => run.isEmoji)
    .map((run) => run.text);

describe("splitEmojis", () => {
  it("separa los emojis de las letras y dice dónde empieza cada trozo", () => {
    expect(splitEmojis("Hola 😀🎉 a todos")).toEqual([
      { text: "Hola ", start: 0, isEmoji: false },
      { text: "😀🎉", start: 5, isEmoji: true },
      { text: " a todos", start: 9, isEmoji: false },
    ]);
    expect(splitEmojis("Hola")).toEqual([
      { text: "Hola", start: 0, isEmoji: false },
    ]);
  });

  it("no parte un emoji hecho de varios: una familia, una bandera, un tono de piel, un número", () => {
    for (const emoji of ["👨‍👩‍👧", "❤️‍🔥", "🇲🇽", "🏴󠁧󠁢󠁳󠁣󠁴󠁿", "☝🏽", "1️⃣"]) {
      expect(emojisOf(`a${emoji}b`)).toEqual([emoji]);
    }
  });

  it("los números, los símbolos y las líneas de derecha a izquierda no se separan", () => {
    expect(emojisOf("5 # * © ❤")).toEqual([]);
    expect(splitEmojis("مرحبا 😀")).toHaveLength(1);
  });
});
