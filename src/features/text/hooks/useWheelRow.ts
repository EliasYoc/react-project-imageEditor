import { useEffect, useEffectEvent, useRef, type WheelEvent } from "react";
import { useResizeObserver } from "../../../hooks/useResizeObserver";

/** Sin moverse este rato (ms), la fila ya está quieta. Safari no tenía `scrollend`. */
const SETTLE_MS = 150;
/** Lo que puede separarse del centro la elegida, en píxeles, por el redondeo. */
const CENTER_TOLERANCE = 2;
/** Lo que gira la rueda, en píxeles, para pasar a la opción de al lado. */
const WHEEL_STEP = 40;
/** `WheelEvent.DOM_DELTA_LINE`: algunos navegadores miden la rueda en líneas. */
const WHEEL_LINE_MODE = 1;
const WHEEL_LINE_HEIGHT = 16;

export interface WheelRowOptions<Id extends string> {
  /** Las opciones, en el orden de la fila. */
  ids: readonly Id[];
  /** La del texto. */
  chosenId: Id;
  /** El texto: al cambiar a otro, la fila va a su opción de golpe. */
  textId: string;
  /**
   * Aplica la opción al texto. Si tarda (hay que descargar algo),
   * `isStillPicked` dice si no se eligió otra mientras tanto.
   */
  onPick: (id: Id, isStillPicked: () => boolean) => void;
  /**
   * Descarga lo que cambia el ancho de las opciones (sus fuentes). Al
   * terminar, la elegida vuelve al centro. Se llama otra vez si cambia.
   */
  loadItems?: () => Promise<unknown>;
}

const centerOf = (item: HTMLElement) => item.offsetLeft + item.offsetWidth / 2;

/**
 * Una fila de opciones como una rueda: la que queda en el centro es la del
 * texto. Al deslizarla, el texto cambia en el momento; al pulsar una, o si
 * cambia desde otro sitio («Fuente y estilo», «Deshacer», otro texto), la fila
 * la lleva al centro.
 */
export const useWheelRow = <Id extends string>({
  ids,
  chosenId,
  textId,
  onPick,
  loadItems,
}: WheelRowOptions<Id>) => {
  const listRef = useRef<HTMLDivElement>(null);
  const wheelTurn = useRef(0);
  const shownTextId = useRef<string | null>(null);
  /**
   * La última opción elegida en la fila. Puede no ser aún la del texto, si se
   * está descargando.
   */
  const pickedId = useRef<Id | null>(null);
  /**
   * La fila se mueve porque la desliza el usuario. Si la mueve la app, las
   * opciones que pasan por el centro no se eligen.
   */
  const isUserScrolling = useRef(false);

  /** Cuánto hay que desplazar la fila para que la opción quede en el centro. */
  const scrollLeftFor = (list: HTMLElement, id: Id) =>
    centerOf(list.children[ids.indexOf(id)] as HTMLElement) -
    list.clientWidth / 2;

  /** La opción que está más cerca del centro de la fila. */
  const centeredId = (list: HTMLElement): Id => {
    const middle = list.scrollLeft + list.clientWidth / 2;
    const distances = ([...list.children] as HTMLElement[]).map((item) =>
      Math.abs(centerOf(item) - middle)
    );
    return ids[distances.indexOf(Math.min(...distances))];
  };

  /** `auto`: con suavidad, salvo con el movimiento reducido (ver el CSS). */
  const centerOn = (id: Id, behavior: ScrollBehavior) => {
    const list = listRef.current;
    if (!list) return;
    isUserScrolling.current = false;
    list.scrollTo({ left: scrollLeftFor(list, id), behavior });
  };

  const apply = (id: Id) => {
    pickedId.current = id;
    onPick(id, () => pickedId.current === id);
  };

  const currentId = () => pickedId.current ?? chosenId;

  const pick = (id: Id) => {
    centerOn(id, "auto");
    if (id !== currentId()) apply(id);
  };

  const pickCentered = useEffectEvent((list: HTMLElement) => {
    if (!isUserScrolling.current) return;
    const id = centeredId(list);
    if (id !== currentId()) apply(id);
  });

  /**
   * Con la fila quieta, la elegida está siempre en el centro. Al pulsar una
   * opción justo después de deslizar, Chrome lleva la fila hasta ella y luego
   * la devuelve de un salto a donde iba a parar el dedo.
   */
  const keepChosenCentered = useEffectEvent((list: HTMLElement) => {
    if (isUserScrolling.current) return;
    const offset = list.scrollLeft - scrollLeftFor(list, currentId());
    if (Math.abs(offset) > CENTER_TOLERANCE) centerOn(currentId(), "auto");
  });

  useEffect(function watchScroll() {
    const list = listRef.current;
    if (!list) return;
    let settleTimer: number | undefined;
    const onScroll = () => {
      pickCentered(list);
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

  const followText = useEffectEvent(() => {
    const isSameText = shownTextId.current === textId;
    shownTextId.current = textId;
    // La eligió esta fila: ya está en el centro, o de camino.
    if (pickedId.current === chosenId) return;
    pickedId.current = null;
    centerOn(chosenId, isSameText ? "auto" : "instant");
  });

  useEffect(
    function followChoiceOfText() {
      followText();
    },
    [textId, chosenId]
  );

  const centerWhenLoaded = useEffectEvent(() => {
    if (!isUserScrolling.current) centerOn(currentId(), "instant");
  });

  useEffect(
    function waitForItems() {
      if (!loadItems) return;
      let isCancelled = false;
      void loadItems().then(() => {
        if (!isCancelled) centerWhenLoaded();
      });
      return () => {
        isCancelled = true;
      };
    },
    [loadItems]
  );

  // Al girar el móvil, la elegida sigue en el centro.
  useResizeObserver(listRef, () => centerOn(currentId(), "instant"));

  return {
    listRef,
    pick,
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
      const next = ids[ids.indexOf(currentId()) + step];
      if (next) pick(next);
    },
  };
};
