/**
 * Los fotogramas por segundo que se ofrecen al exportar un video: el ritmo
 * ligero (se exporta antes y pesa menos) y el fluido.
 *
 * A 60 fps, con la misma calidad que a 30, las manchas animadas salen igual
 * de nítidas (medido en Edge: 37,3 dB de PSNR contra 37,2) y el archivo pesa
 * un 20 % más.
 */
export const LOW_FRAME_RATE = 30;
export const HIGH_FRAME_RATE = 60;

/**
 * Las opciones del video de un lienzo o una foto con algo que se mueve: no
 * hay un original que limite, todo se pinta en cada fotograma.
 */
export const ANIMATION_FRAME_RATES = [LOW_FRAME_RATE, HIGH_FRAME_RATE] as const;

/**
 * Un lienzo o una foto con audio y nada que se mueva: los fps no cambian lo
 * que se ve, así que no se pregunta y va al ritmo ligero.
 */
export const STILL_FRAME_RATES = [LOW_FRAME_RATE] as const;
