/**
 * El video de un lienzo o una foto con algo que se mueve (GIFs, stickers,
 * manchas animadas): lo que dura y sus fotogramas por segundo. Los GIFs y
 * los stickers se repiten, cada uno con su ritmo, hasta el final.
 *
 * A 60 fps, con la misma calidad que a 30, las manchas animadas salen igual
 * de nítidas (medido en Edge: 37,3 dB de PSNR contra 37,2) y el archivo pesa
 * un 20 % más.
 */
export const ANIMATION_VIDEO_SECONDS = 15;
export const ANIMATION_FRAME_RATE = 60;
