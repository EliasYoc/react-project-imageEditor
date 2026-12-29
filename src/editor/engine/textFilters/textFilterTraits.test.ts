import { describe, expect, it } from "vitest";
import type { TextFilterId } from "../../model/types";
import {
  TEXT_FILTER_LOOP_SECONDS,
  TEXT_FILTER_TRAITS,
  textFilterFrame,
  textFilterFrameSeconds,
} from "./textFilterTraits";

const FILTERS = Object.keys(TEXT_FILTER_TRAITS) as TextFilterId[];

describe("textFilterFrame", () => {
  it("cambia al ritmo de cada filtro, no en cada fotograma de la pantalla", () => {
    expect(textFilterFrame("neon", 1 / 60)).toBe(0);
    expect(textFilterFrame("neon", 1 / 30)).toBe(1);
    expect(textFilterFrame("pixel", 0.24)).toBe(0);
    expect(textFilterFrame("pixel", 0.25)).toBe(1);
  });

  it("vuelve a empezar a los 15 s, para que los videos se vean en bucle", () => {
    for (const filter of FILTERS) {
      expect(textFilterFrame(filter, TEXT_FILTER_LOOP_SECONDS)).toBe(0);
      expect(textFilterFrame(filter, TEXT_FILTER_LOOP_SECONDS + 2)).toBe(
        textFilterFrame(filter, 2)
      );
    }
  });

  it("el segundo de un fotograma cae en ese mismo fotograma", () => {
    for (const filter of FILTERS) {
      const { framesPerSecond } = TEXT_FILTER_TRAITS[filter];
      const frames = TEXT_FILTER_LOOP_SECONDS * framesPerSecond;
      for (let frame = 0; frame < frames; frame++) {
        const seconds = textFilterFrameSeconds(filter, frame);
        expect(textFilterFrame(filter, seconds)).toBe(frame);
      }
    }
  });
});
