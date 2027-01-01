/** Safari 17 o posterior. */
interface NavigatorWithAudioSession {
  audioSession?: { type: string };
}

/**
 * Que lo que suena con Web Audio se oiga con el interruptor de silencio del
 * iPhone puesto, como un video.
 */
export const playThroughSilentSwitch = () => {
  const session = (navigator as NavigatorWithAudioSession).audioSession;
  if (session) session.type = "playback";
};
