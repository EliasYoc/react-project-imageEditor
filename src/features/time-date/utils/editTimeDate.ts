import { timeDateBox } from "../../../editor/elements/timeDate/drawTimeDate";
import type {
  DateElement,
  Point,
  Size,
  TimeElement,
} from "../../../editor/model/types";
import { editorStore } from "../../../editor/store/editorStore";

type Placed = Pick<TimeElement, "x" | "y" | "scale" | "rotation">;

/** Media caja de `box` con la escala y el giro del sticker: de su esquina a su centro. */
const halfDiagonal = ({ scale, rotation }: Placed, box: Size): Point => {
  const radians = (rotation * Math.PI) / 180;
  const [halfWidth, halfHeight] = [
    (box.width * scale) / 2,
    (box.height * scale) / 2,
  ];
  return {
    x: halfWidth * Math.cos(radians) - halfHeight * Math.sin(radians),
    y: halfWidth * Math.sin(radians) + halfHeight * Math.cos(radians),
  };
};

/** El centro del sticker, que mide `box` sin escalar. */
export const stickerCenter = (sticker: Placed, box: Size): Point => {
  const half = halfDiagonal(sticker, box);
  return { x: sticker.x + half.x, y: sticker.y + half.y };
};

/**
 * La esquina con la que el sticker, al pasar de medir `before` a medir
 * `after`, sigue con el centro en su sitio. El giro es alrededor de la
 * esquina: con el sticker girado, la esquina se mueve en diagonal.
 */
export const cornerKeepingCenter = (
  sticker: Placed,
  before: Size,
  after: Size
): Point => {
  const from = halfDiagonal(sticker, before);
  const to = halfDiagonal(sticker, after);
  return { x: sticker.x + from.x - to.x, y: sticker.y + from.y - to.y };
};

/**
 * Cambia un sticker de hora o de fecha sin mover su centro: cada diseño mide
 * distinto, y una hora o una fecha más larga, también. Con `mergeKey`, lo
 * que se escribe seguido es un solo paso del historial.
 */
export const editTimeDate = <E extends TimeElement | DateElement>(
  element: E,
  patch: Partial<Omit<E, "id" | "whatTask">>,
  mergeKey?: string
) => {
  const corner = cornerKeepingCenter(
    element,
    timeDateBox(element),
    timeDateBox({ ...element, ...patch })
  );
  editorStore
    .getState()
    .editElement(element.id, { ...patch, ...corner }, mergeKey);
};
