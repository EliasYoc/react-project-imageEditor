import { setStopColor } from "../../../editor/engine/fill/stops";
import type { ColorStop, Gradient } from "../../../editor/model/types";
import { ColorPopover } from "../ColorPopover";
import { stopColorLabel } from "./stopsText";

interface StopColorPopoverProps {
  gradient: Gradient;
  /** La parada cuyo color se edita. */
  stop: ColorStop;
  /** La parada en la barra, o `null` si está cerrado (`anchorFor` de `useOpenStop`). */
  anchor: HTMLElement | null;
  onClose: () => void;
  /** `mergeKey`: arrastrar en el selector es un solo paso del historial. */
  onChange: (gradient: Gradient, mergeKey: string) => void;
}

/**
 * El color de una parada en un globo junto a ella («Color de la parada N»),
 * igual en el degradado de «Fondo» y en el del texto. Devuelve el degradado
 * entero con ese color cambiado.
 */
export const StopColorPopover = ({
  gradient,
  stop,
  anchor,
  onClose,
  onChange,
}: StopColorPopoverProps) => (
  <ColorPopover
    label={stopColorLabel(gradient.stops.indexOf(stop))}
    anchor={anchor}
    onClose={onClose}
    color={stop.color}
    hasAlpha
    onChange={(color) =>
      onChange(setStopColor(gradient, stop.id, color), `stopColor:${stop.id}`)
    }
  />
);
