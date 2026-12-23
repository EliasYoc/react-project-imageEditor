/** Por dónde va el sonido, en segundos desde el inicio del trozo (null si no suena). */
type PlaybackPosition = () => number | null;

let playbackPosition: PlaybackPosition | null = null;

/**
 * Mientras suena el audio (en su panel o con la píldora), la tarjeta de la
 * canción y las notificaciones van al compás de lo que se oye: `position`
 * dice por dónde va.
 */
export const followAudioPlayback = (position: PlaybackPosition) => {
  playbackPosition = position;
};

/** Por dónde va el audio que suena, desde el inicio del trozo; null si no suena. */
export const audioPlaybackSeconds = () => playbackPosition?.() ?? null;
