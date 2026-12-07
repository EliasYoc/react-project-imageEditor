import { isDeepEqual } from "../../../lib/isDeepEqual";
import type { Gradient } from "../../model/types";

/** El degradado con sus opciones sin elegir puestas como se ven (óvalo, una repetición…). */
const withDefaultOptions = (gradient: Gradient): Gradient => ({
  ...gradient,
  radialShape: gradient.radialShape ?? "ellipse",
  repetitions: gradient.repetitions ?? 1,
  hasHardEdges: gradient.hasHardEdges ?? false,
  isMirrored: gradient.isMirrored ?? false,
});

/**
 * Los dos degradados se ven igual: elegir «Óvalo» o no haberlo elegido nunca
 * da lo mismo.
 */
export const isSameGradient = (a: Gradient, b: Gradient) =>
  isDeepEqual(withDefaultOptions(a), withDefaultOptions(b));
