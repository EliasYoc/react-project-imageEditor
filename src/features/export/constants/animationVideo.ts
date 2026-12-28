/**
 * Lo que puede durar el video de un lienzo o una foto con algo que se mueve
 * (GIFs, stickers, manchas animadas), en segundos, si nada del documento lo
 * decide (ver `contentVideoSeconds`). Los GIFs y los stickers se repiten,
 * cada uno con su ritmo, hasta el final.
 */
export const ANIMATION_VIDEO_SECONDS = [15, 30, 60] as const;
