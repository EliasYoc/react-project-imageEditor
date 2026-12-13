/**
 * Cuántos minutos puede durar un video, según dónde se escribe al exportarlo
 * (ver features/export/utils/videoExportFile.ts):
 *
 * - **En memoria**, si el navegador no deja escribir en el disco: el MP4 se
 *   arma entero ahí, unos 47 MB por minuto en Full HD, y con más un teléfono
 *   se queda sin memoria y cierra la pestaña.
 * - **En el disco, en un móvil:** la memoria ya no limita, pero exportar
 *   tarda más o menos lo que dura el video, calienta el teléfono y gasta
 *   batería, y si la pantalla se bloquea la exportación se para.
 * - **En el disco, en un ordenador.**
 */
export const MAX_VIDEO_MINUTES = {
  inMemory: 2,
  onDiskTouch: 10,
  onDiskDesktop: 20,
} as const;
