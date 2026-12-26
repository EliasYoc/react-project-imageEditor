// Lo que el resto de la app usa del guardado automático.
export {
  useDrawingThumbnail,
  useHasPendingDrawing,
} from "./stores/pendingDrawingStore";
export { useIsOutOfSpace } from "./stores/saveStatusStore";
export { drawingSaver } from "./utils/drawingSaver";
export {
  lookForPendingDrawing,
  openPendingDrawing,
} from "./utils/pendingDrawing";
