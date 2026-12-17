import { describe, expect, it } from "vitest";
import { ANNOUNCEMENT } from "./announcement";
import { MAX_RELEASE_NOTES, RELEASE_NOTES } from "./releaseNotes";

const dates = RELEASE_NOTES.map(({ date }) => date);

describe("lista de novedades", () => {
  it(`no pasa de ${MAX_RELEASE_NOTES}: al añadir una, se quita la más antigua`, () => {
    expect(RELEASE_NOTES.length).toBeLessThanOrEqual(MAX_RELEASE_NOTES);
  });

  it("va de la más reciente a la más antigua, con una entrada por publicación", () => {
    expect(dates).toEqual([...new Set(dates)].sort().reverse());
  });

  it("la novedad que se anuncia en el inicio está en la lista", () => {
    expect(dates).toContain(ANNOUNCEMENT.date);
  });
});
