import { useEffect, useEffectEvent, useRef, type WheelEvent } from "react";
import { ensureFont } from "../../../editor/elements/fontLoader";
import { FONTS, type FontId } from "../../../editor/elements/fonts";
import type { TextElement } from "../../../editor/model/types";
import { editTextStyle } from "../../../editor/stage/editTextStyle";
import { useResizeObserver } from "../../../hooks/useResizeObserver";

/** Sin moverse este rato (ms), la fila ya está quieta. Safari no tenía `scrollend`. */
const SETTLE_MS = 150;
/** Lo que puede separarse del centro la elegida, en píxeles, por el redondeo. */
const CENTER_TOLERANCE = 2;
/** Lo que gira la rueda, en píxeles, para pasar a la fuente de al lado. */
const WHEEL_STEP = 40;
/** `WheelEvent.DOM_DELTA_LINE`: algunos navegadores miden la rueda en líneas. */
const WHEEL_LINE_MODE = 1;
const WHEEL_LINE_HEIGHT = 16;

const centerOf = (item: HTMLElement) => item.offsetLeft + item.offsetWidth / 2;

/** Cuánto hay que desplazar la fila para que la fuente quede en el centro. */
const scrollLeftFor = (list: HTMLElement, fontId: FontId) => {
  const item = list.children[FONTS.findIndex(({ id }) => id === fontId)];
  return centerOf(item as HTMLElement) - list.clientWidth / 2;
};

/** La fuente que está más cerca del centro de la fila. */
const centeredFont = (list: HTMLElement): FontId => {
  const middle = list.scrollLeft + list.clientWidth / 2;
  const distances = ([...list.children] as HTMLElement[]).map((item) =>
    Math.abs(centerOf(item) - middle)
  );
  return FONTS[distances.indexOf(Math.min(...distances))].id;
};

/**
 * La fila de fuentes como una rueda: la fuente que queda en el centro es la
 * del texto. Al deslizarla, el texto cambia en el momento; al pulsar una, o si
 * la fuente cambia desde otro sitio («Fuente y estilo», «Deshacer», otro
 * texto), la fila la lleva al centro.
 */
export const useFontRow = (text: TextElement) => {
  const listRef = useRef<HTMLDivElement>(null);
  const wheelTurn = useRef(0);
  const shownTextId = useRef<string | null>(null);
  /**
   * La última fuente elegida en la fila. Puede no ser aún la del texto, si se
   * está descargando.
   */
  const pickedFont = useRef<FontId | null>(null);
  /**
   * La fila se mueve porque la desliza el usuario. Si la mueve la app, las
   * fuentes que pasan por el centro no se eligen.
   */
  const isUserScrolling = useRef(false);

  /** `auto`: con suavidad, salvo con el movimiento reducido (ver el CSS). */
  const centerOn = (fontId: FontId, behavior: ScrollBehavior) => {
    const list = listRef.current;
    if (!list) return;
    isUserScrolling.current = false;
    list.scrollTo({ left: scrollLeftFor(list, fontId), behavior });
  };

  const applyFont = (fontId: FontId) => {
    pickedFont.current = fontId;
    void ensureFont(fontId, text.fontWeight).then(() => {
      // Mientras se descargaba, se pudo elegir otra.
      if (pickedFont.current !== fontId) return;
      // Un gesto pasa por varias fuentes, pero es un solo paso del historial.
      editTextStyle(
        text.id,
        { fontId, barStyle: { fontId } },
        `font-row:${text.id}`
      );
    });
  };

  const currentFont = () => pickedFont.current ?? text.fontId;

  const pickFont = (fontId: FontId) => {
    centerOn(fontId, "auto");
    if (fontId !== currentFont()) applyFont(fontId);
  };

  const pickCenteredFont = useEffectEvent((list: HTMLElement) => {
    if (!isUserScrolling.current) return;
    const fontId = centeredFont(list);
    if (fontId !== currentFont()) applyFont(fontId);
  });

  /**
   * Con la fila quieta, la elegida está siempre en el centro. Al pulsar una
   * fuente justo después de deslizar, Chrome lleva la fila hasta ella y luego
   * la devuelve de un salto a donde iba a parar el dedo.
   */
  const keepChosenCentered = useEffectEvent((list: HTMLElement) => {
    if (isUserScrolling.current) return;
    const offset = list.scrollLeft - scrollLeftFor(list, currentFont());
    if (Math.abs(offset) > CENTER_TOLERANCE) centerOn(currentFont(), "auto");
  });

  useEffect(function watchScroll() {
    const list = listRef.current;
    if (!list) return;
    let settleTimer: number | undefined;
    const onScroll = () => {
      pickCenteredFont(list);
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(
        () => keepChosenCentered(list),
        SETTLE_MS
      );
    };
    list.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      list.removeEventListener("scroll", onScroll);
      window.clearTimeout(settleTimer);
    };
  }, []);

  useEffect(
    function followFontOfText() {
      const isSameText = shownTextId.current === text.id;
      shownTextId.current = text.id;
      // La eligió esta fila: ya está en el centro, o de camino.
      if (pickedFont.current === text.fontId) return;
      pickedFont.current = null;
      centerOn(text.fontId, isSameText ? "auto" : "instant");
    },
    [text.id, text.fontId]
  );

  const centerWhenLoaded = useEffectEvent(() => {
    if (!isUserScrolling.current) centerOn(currentFont(), "instant");
  });

  useEffect(
    function loadFonts() {
      let isCancelled = false;
      // Cada fuente mide lo que su nombre, y eso cambia al descargarse.
      void Promise.all(
        FONTS.map(({ id }) => ensureFont(id, text.fontWeight))
      ).then(() => {
        if (!isCancelled) centerWhenLoaded();
      });
      return () => {
        isCancelled = true;
      };
    },
    [text.fontWeight]
  );

  // Al girar el móvil, la elegida sigue en el centro.
  useResizeObserver(listRef, () => centerOn(currentFont(), "instant"));

  return {
    listRef,
    pickFont,
    onPointerDown: () => {
      isUserScrolling.current = true;
    },
    /**
     * De lado (panel táctil, Mayús + rueda) la desliza el navegador. La rueda
     * de un ratón va de arriba abajo, y no la movería: pasa a la de al lado.
     */
    onWheel: ({ deltaX, deltaY, deltaMode, shiftKey }: WheelEvent) => {
      if (shiftKey || Math.abs(deltaX) >= Math.abs(deltaY)) {
        isUserScrolling.current = true;
        return;
      }
      const isInLines = deltaMode === WHEEL_LINE_MODE;
      wheelTurn.current += deltaY * (isInLines ? WHEEL_LINE_HEIGHT : 1);
      if (Math.abs(wheelTurn.current) < WHEEL_STEP) return;
      const step = Math.sign(wheelTurn.current);
      wheelTurn.current = 0;
      const index = FONTS.findIndex(({ id }) => id === currentFont());
      const next = FONTS[index + step];
      if (next) pickFont(next.id);
    },
  };
};
