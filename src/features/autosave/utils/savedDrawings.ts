// Buscar y abrir un dibujo guardado, en un solo trozo que se descarga aparte
// del inicio. Con uno para cada cosa, el inicio se parte en más archivos, que
// comprimen peor: pesaba 0,9 kB más.
export { readThumbnail } from "./drawingStorage";
export { findPendingDrawing } from "./findPendingDrawing";
export { openSavedDrawing } from "./openSavedDrawing";
