import type { Group as KonvaGroup } from "konva/lib/Group";
import type { Image as KonvaImageNode } from "konva/lib/shapes/Image";
import { useEffect, type RefObject } from "react";
import { isTypingTarget } from "../../lib/isTypingTarget";
import { getLocalPoint, getPointerSamples } from "../engine/pointer";
import { pinchView, type View } from "../engine/viewport";
import type { Point } from "../model/types";
import { editorStore } from "../store/editorStore";
import { createBrushCursor } from "./brushCursor";
import { isDeselectingEvent } from "./deselectingEvents";
import type { ElementPinch, Touch } from "./elementPinch";
import { createStrokeSession, type LiveBlur } from "./strokeSession";
import { selectZoomLimits, viewStore } from "./viewStore";

/**
 * Si un segundo dedo toca la pantalla antes de este tiempo, el trazo que
 * empezó el primero se descarta: era el inicio de un pellizco, no un dibujo.
 */
const MULTI_TOUCH_CANCEL_MS = 300;
/** Un toque con dos dedos: más corto que esto y casi sin moverse. */
const TWO_FINGER_TAP_MS = 250;
const TWO_FINGER_TAP_SLOP = 10;
/** Dos toques con dos dedos en este tiempo = ajustar a pantalla. */
const DOUBLE_TAP_MS = 400;
/** Sensibilidad del zoom con Ctrl + rueda (y el pellizco del trackpad). */
const WHEEL_ZOOM_SPEED = 0.002;
/**
 * Un clic (modo Dibujar): soltar antes de este tiempo y casi sin moverse.
 * Sobre un elemento, selecciona en vez de pintar un punto.
 */
const CLICK_MS = 300;
const CLICK_SLOP = 6;

type Gesture =
  | { kind: "idle" }
  | {
      kind: "drawing";
      pointerId: number;
      /** Dónde y cuándo empezó, y si se movió: ¿fue un clic? */
      start: Point;
      startedAt: number;
      hasMoved: boolean;
    }
  | {
      /** Un puntero apoyado que solo puede acabar en un toque (`onTap`). */
      kind: "pressing";
      pointerId: number;
      start: Point;
      hasMoved: boolean;
    }
  | { kind: "panning"; pointerId: number; last: Point }
  | {
      kind: "pinching";
      ids: [number, number];
      start: { view: View; mid: Point; distance: number };
      startedAt: number;
      hasMoved: boolean;
    }
  | { kind: "pinchingElement"; ids: [number, number]; pinch: ElementPinch };

interface StageInputOptions {
  containerRef: RefObject<HTMLDivElement | null>;
  /** Dibujar con un dedo, el ratón o el lápiz (modo Dibujar). */
  canDraw: boolean;
  /** Zoom y desplazamiento (en todas las secciones). */
  canNavigate: boolean;
  liveCanvas: HTMLCanvasElement;
  /** Nodos del trazo en curso en la capa de pintura y en la del resaltador. */
  liveNodeRef: RefObject<KonvaImageNode | null>;
  highlightLiveNodeRef: RefObject<KonvaImageNode | null>;
  /** Nodo de la capa de pintura (ver `paintRasterNode` en `strokeSession`). */
  paintRasterNodeRef: RefObject<KonvaImageNode | null>;
  /** Grupo de Konva con los círculos que marcan el tamaño del pincel. */
  cursorRef: RefObject<KonvaGroup | null>;
  requestDraw: () => void;
  /** Lo que el trazo en curso necesita para el desenfoque (ver `LiveBlur`). */
  liveBlur: LiveBlur;
  /**
   * Empieza un pellizco: en modo Texto hay que soltar el elemento que Konva
   * estuviera arrastrando con el primer dedo.
   */
  onPinchStart?: () => void;
  /**
   * Pellizcar un elemento en lugar de hacer zoom (modo Texto). Se prueba con
   * el elemento seleccionado al apoyar el segundo dedo (el primero puede
   * haberlo seleccionado al tocarlo). Devuelve null si los dedos no están
   * sobre él: entonces el pellizco es zoom.
   */
  startElementPinch?: (
    elementId: string,
    touches: [Touch, Touch]
  ) => ElementPinch | null;
  /**
   * El elemento bajo un punto del área del lienzo, o null (modo Dibujar). Un
   * clic sobre uno no pinta: pasa a modo Texto con él seleccionado.
   */
  findElementAt?: (point: Point) => string | null;
  /** Un toque o un clic, sin arrastrar (sección Reproductor). */
  onTap?: () => void;
}

/** Un clic sobre un elemento en modo Dibujar: se pasa a moverlo en modo Texto. */
const selectInTextMode = (elementId: string) => {
  const { setMode, selectElement } = editorStore.getState();
  setMode("text");
  selectElement(elementId);
};

const midpoint = (a: Point, b: Point): Point => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Toda la entrada del lienzo con Pointer Events (ratón, dedo y lápiz):
 *
 * - dibujar: botón principal, un dedo o la punta del lápiz. Un clic sobre un
 *   elemento (sin arrastrar) no pinta: pasa a modo Texto con él seleccionado;
 * - tocar: en Reproductor, un dedo o un clic que no se mueve (`onTap`);
 * - desplazar: espacio + arrastrar, botón central o la rueda;
 * - zoom: Ctrl/⌘ + rueda, pellizco del trackpad o con dos dedos;
 * - escalar y girar el elemento seleccionado: pellizcarlo con dos dedos;
 * - ajustar a pantalla: doble toque con dos dedos.
 *
 * Es una pequeña máquina de estados (`gesture`): así un gesto nunca deja un
 * trazo a medias y un trazo nunca se convierte en gesto por accidente. Los
 * listeners son nativos y el estado vive en variables locales del efecto, de
 * modo que nada de esto provoca renders de React.
 */
export function useStageInput({
  containerRef,
  canDraw,
  canNavigate,
  liveCanvas,
  liveNodeRef,
  highlightLiveNodeRef,
  paintRasterNodeRef,
  cursorRef,
  requestDraw,
  liveBlur,
  onPinchStart,
  startElementPinch,
  findElementAt,
  onTap,
}: StageInputOptions) {
  useEffect(() => {
    const container = containerRef.current;
    if ((!canDraw && !canNavigate) || !container) return;

    const strokes = createStrokeSession({
      liveCanvas,
      liveNodes: { paint: liveNodeRef, highlight: highlightLiveNodeRef },
      paintRasterNode: paintRasterNodeRef,
      requestDraw,
      liveBlur,
    });
    const brushCursor = canDraw ? createBrushCursor(cursorRef) : null;
    /** Dedos apoyados, en coordenadas del área del lienzo. */
    const touches = new Map<number, Point>();
    let gesture: Gesture = { kind: "idle" };
    let isPenDown = false;
    let isSpaceDown = false;
    let isPointerOver = false;
    let lastTwoFingerTap = 0;
    let rect = container.getBoundingClientRect();

    const local = (event: { clientX: number; clientY: number }) =>
      getLocalPoint(event, rect);

    const setPanCursor = (state: "ready" | "active" | null) => {
      if (state) container.dataset.pan = state;
      else delete container.dataset.pan;
    };

    // ------------------------------------------------ gestos

    const startPinch = () => {
      const [[idA, a], [idB, b]] = [...touches];
      const { selectedElementId } = editorStore.getState();
      const elementPinch =
        selectedElementId &&
        startElementPinch?.(selectedElementId, [
          { id: idA, point: a },
          { id: idB, point: b },
        ]);
      if (elementPinch) {
        gesture = {
          kind: "pinchingElement",
          ids: [idA, idB],
          pinch: elementPinch,
        };
        return;
      }
      gesture = {
        kind: "pinching",
        ids: [idA, idB],
        start: {
          view: viewStore.getState().view,
          mid: midpoint(a, b),
          distance: Math.max(1, distance(a, b)),
        },
        startedAt: performance.now(),
        hasMoved: false,
      };
    };

    const updatePinch = () => {
      if (gesture.kind !== "pinching") return;
      const a = touches.get(gesture.ids[0]);
      const b = touches.get(gesture.ids[1]);
      if (!a || !b) return;
      const mid = midpoint(a, b);
      const spread = distance(a, b);
      if (
        distance(mid, gesture.start.mid) > TWO_FINGER_TAP_SLOP ||
        Math.abs(spread - gesture.start.distance) > TWO_FINGER_TAP_SLOP
      ) {
        gesture.hasMoved = true;
      }
      const view = viewStore.getState();
      view.setView(
        pinchView(gesture.start, mid, spread, selectZoomLimits(view))
      );
    };

    const endPinch = () => {
      if (gesture.kind !== "pinching") return;
      const now = performance.now();
      const isTap =
        !gesture.hasMoved && now - gesture.startedAt < TWO_FINGER_TAP_MS;
      gesture = { kind: "idle" };
      if (!isTap) return;
      if (now - lastTwoFingerTap < DOUBLE_TAP_MS) {
        viewStore.getState().fitToScreen();
        lastTwoFingerTap = 0;
      } else {
        lastTwoFingerTap = now;
      }
    };

    // ------------------------------------------------ puntero

    /**
     * Mide el área del lienzo y, si cambió y el ResizeObserver aún no avisó
     * (p. ej. se empieza a dibujar en el mismo frame en que aparece la
     * cabecera), actualiza la vista antes de convertir coordenadas.
     */
    const measure = () => {
      rect = container.getBoundingClientRect();
      const { stageSize, setStageSize } = viewStore.getState();
      if (rect.width !== stageSize.width || rect.height !== stageSize.height) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    };

    const capture = (pointerId: number) => {
      try {
        container.setPointerCapture(pointerId);
      } catch {
        // El puntero ya no está activo: todo funciona igual, sin captura.
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      measure();
      const point = local(event);

      if (event.pointerType === "touch") {
        // Sin otros dedos apoyados: si queda alguno, es uno que se soltó sin
        // que Safari avisara (ver `whilePressed`), y este no es un pellizco.
        if (event.isPrimary) touches.clear();
        touches.set(event.pointerId, point);
        brushCursor?.hide();
        // Con el lápiz apoyado, los toques son la palma de la mano.
        if (isPenDown) return;
        if (touches.size === 2) {
          if (gesture.kind === "drawing") {
            // Un trazo que ya lleva un rato no se convierte en gesto.
            if (strokes.age() > MULTI_TOUCH_CANCEL_MS) return;
            strokes.cancel();
            gesture = { kind: "idle" };
          }
          // Con dos dedos ya no es un toque.
          if (gesture.kind === "pressing") gesture = { kind: "idle" };
          if (gesture.kind === "idle" && canNavigate) {
            onPinchStart?.();
            startPinch();
          }
          return;
        }
        if (touches.size > 2) return;
      }

      if (gesture.kind !== "idle") return;

      // Desplazar: botón central, o espacio + botón principal.
      const wantsPan =
        event.button === 1 || (event.button === 0 && isSpaceDown);
      if (wantsPan && canNavigate) {
        event.preventDefault();
        capture(event.pointerId);
        gesture = { kind: "panning", pointerId: event.pointerId, last: point };
        setPanCursor("active");
        brushCursor?.hide();
        return;
      }

      if (onTap) {
        if (event.button !== 0) return;
        capture(event.pointerId);
        gesture = {
          kind: "pressing",
          pointerId: event.pointerId,
          start: point,
          hasMoved: false,
        };
        return;
      }

      // Dibujar: solo el botón principal (clic izquierdo, dedo, punta del
      // lápiz). En modo Texto ese puntero es de Konva (seleccionar, arrastrar),
      // y el toque que quitó la selección para pasar a Dibujar tampoco dibuja.
      if (event.button !== 0 || !canDraw || isDeselectingEvent(event)) return;
      event.preventDefault();
      capture(event.pointerId);
      if (event.pointerType === "pen") isPenDown = true;
      gesture = {
        kind: "drawing",
        pointerId: event.pointerId,
        start: point,
        startedAt: performance.now(),
        hasMoved: false,
      };
      strokes.start(event, rect);
    };

    const onPointerMove = (event: PointerEvent) => {
      isPointerOver = true;
      const point = local(event);
      if (event.pointerType === "touch" && touches.has(event.pointerId)) {
        touches.set(event.pointerId, point);
      }
      const isHoverDevice = event.pointerType !== "touch";

      switch (gesture.kind) {
        case "drawing":
          if (gesture.pointerId !== event.pointerId) return;
          if (distance(point, gesture.start) > CLICK_SLOP) {
            gesture.hasMoved = true;
          }
          strokes.extend(getPointerSamples(event), rect);
          if (isHoverDevice) brushCursor?.follow(point);
          return;
        case "pressing":
          if (
            gesture.pointerId === event.pointerId &&
            distance(point, gesture.start) > CLICK_SLOP
          ) {
            gesture.hasMoved = true;
          }
          return;
        case "panning":
          if (gesture.pointerId !== event.pointerId) return;
          viewStore
            .getState()
            .panBy(point.x - gesture.last.x, point.y - gesture.last.y);
          gesture.last = point;
          return;
        case "pinching":
          updatePinch();
          return;
        case "pinchingElement": {
          const a = touches.get(gesture.ids[0]);
          const b = touches.get(gesture.ids[1]);
          if (a && b) gesture.pinch.update(a, b);
          return;
        }
        case "idle":
          // Ratón o lápiz en el aire: el círculo muestra el tamaño del pincel.
          if (isHoverDevice && !isSpaceDown) brushCursor?.follow(point);
      }
    };

    const release = (event: PointerEvent, commit: boolean) => {
      touches.delete(event.pointerId);
      if (event.pointerType === "pen") isPenDown = false;

      if (gesture.kind === "drawing" && gesture.pointerId === event.pointerId) {
        const isClick =
          commit &&
          !gesture.hasMoved &&
          performance.now() - gesture.startedAt < CLICK_MS;
        const clickedElement = isClick ? findElementAt?.(gesture.start) : null;
        // Un clic sobre un elemento no pinta un punto: lo selecciona.
        if (clickedElement) strokes.cancel();
        else if (commit) strokes.finish();
        else strokes.cancel();
        gesture = { kind: "idle" };
        if (clickedElement) selectInTextMode(clickedElement);
      } else if (
        gesture.kind === "pressing" &&
        gesture.pointerId === event.pointerId
      ) {
        const isTap = commit && !gesture.hasMoved;
        gesture = { kind: "idle" };
        if (isTap) onTap?.();
      } else if (
        gesture.kind === "panning" &&
        gesture.pointerId === event.pointerId
      ) {
        gesture = { kind: "idle" };
        setPanCursor(isSpaceDown ? "ready" : null);
      } else if (
        gesture.kind === "pinching" &&
        gesture.ids.includes(event.pointerId)
      ) {
        // El dedo que queda no empieza a dibujar: solo un pointerdown nuevo
        // inicia un trazo.
        if (commit) endPinch();
        else gesture = { kind: "idle" };
      } else if (
        gesture.kind === "pinchingElement" &&
        gesture.ids.includes(event.pointerId)
      ) {
        if (commit) gesture.pinch.finish();
        else gesture.pinch.cancel();
        gesture = { kind: "idle" };
      }
    };

    const onPointerUp = (event: PointerEvent) => release(event, true);
    // El sistema interrumpió el puntero (p. ej. una notificación): se descarta.
    const onPointerCancel = (event: PointerEvent) => release(event, false);
    const onPointerLeave = () => {
      isPointerOver = false;
      brushCursor?.hide();
    };

    // ------------------------------------------------ rueda y teclado

    const onWheel = (event: WheelEvent) => {
      if (!canNavigate) return;
      // Sin esto, Ctrl + rueda haría zoom de toda la página.
      event.preventDefault();
      measure();
      const lineHeight = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
      const dx = event.deltaX * lineHeight;
      const dy = event.deltaY * lineHeight;
      const point = local(event);
      const view = viewStore.getState();

      if (event.ctrlKey || event.metaKey) {
        // El pellizco del trackpad también llega como Ctrl + rueda.
        view.zoomAt(point, Math.exp(-dy * WHEEL_ZOOM_SPEED));
        brushCursor?.follow(point);
      } else if (event.shiftKey && !dx) {
        view.panBy(-dy, 0);
      } else {
        view.panBy(-dx, -dy);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (!canNavigate) return;
      if (event.code !== "Space" || isTypingTarget(event.target)) return;
      // Si un botón tiene el foco y el puntero no está sobre el lienzo, el
      // espacio es para el botón (navegación con teclado).
      const isFocusOnControl = event.target !== document.body;
      if (isFocusOnControl && !isPointerOver) return;
      // Evita que el espacio "pulse" el botón que tenga el foco.
      event.preventDefault();
      if (isSpaceDown) return;
      isSpaceDown = true;
      if (gesture.kind === "idle") setPanCursor("ready");
      brushCursor?.hide();
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code !== "Space") return;
      isSpaceDown = false;
      if (gesture.kind !== "panning") setPanCursor(null);
    };

    // Si la ventana pierde el foco con el espacio apretado, nunca llega keyup.
    const onBlur = () => {
      isSpaceDown = false;
      if (gesture.kind !== "panning") setPanCursor(null);
    };

    // Mantener presionado en el móvil no debe abrir el menú contextual.
    const onContextMenu = (event: Event) => event.preventDefault();

    const listeners: [
      EventTarget,
      string,
      EventListener,
      AddEventListenerOptions?,
    ][] = [
      [container, "pointerdown", onPointerDown as EventListener],
      [container, "pointermove", onPointerMove as EventListener],
      // Soltar se escucha en la ventana: un dedo que empezó en el lienzo puede
      // terminar fuera. Si lo que tocaba desaparece con el dedo apoyado (la
      // capa del editor de texto al cerrarse), el navegador manda el
      // `pointerup` a lo que haya debajo al soltarlo, p. ej. la barra del pie.
      // Escuchándolo solo en el área, ese dedo seguiría en `touches` y el
      // siguiente toque de un dedo sería un pellizco.
      [window, "pointerup", onPointerUp as EventListener],
      [window, "pointercancel", onPointerCancel as EventListener],
      [container, "pointerleave", onPointerLeave],
      [container, "wheel", onWheel as EventListener, { passive: false }],
      [container, "contextmenu", onContextMenu],
      [window, "keydown", onKeyDown as EventListener],
      [window, "keyup", onKeyUp as EventListener],
      [window, "blur", onBlur],
    ];
    for (const [target, type, listener, options] of listeners) {
      target.addEventListener(type, listener, options);
    }
    return () => {
      for (const [target, type, listener, options] of listeners) {
        target.removeEventListener(type, listener, options);
      }
      strokes.cancel();
      brushCursor?.stop();
      setPanCursor(null);
    };
  }, [
    containerRef,
    canDraw,
    canNavigate,
    liveCanvas,
    liveNodeRef,
    highlightLiveNodeRef,
    paintRasterNodeRef,
    cursorRef,
    requestDraw,
    liveBlur,
    onPinchStart,
    startElementPinch,
    findElementAt,
    onTap,
  ]);
}
