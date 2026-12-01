import type { Transformer as KonvaTransformer } from "konva/lib/shapes/Transformer";
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import {
  placeSelectionBar,
  type FreeArea,
} from "../elements/selectionBarPlacement";
import styles from "./SelectionOverlay.module.css";

interface SelectionOverlayProps {
  /** El marco de selección que se sigue. */
  transformerRef: RefObject<KonvaTransformer | null>;
  /** El área del lienzo: mientras se aprieta en ella, la barra se oculta. */
  stageAreaRef: RefObject<HTMLDivElement | null>;
  /** La barra (las acciones del elemento seleccionado). */
  children: ReactNode;
}

/** Una variable CSS de longitud en píxeles (0 si no está puesta). */
const readPixels = (style: CSSStyleDeclaration, name: string) => {
  const value = parseFloat(style.getPropertyValue(name));
  return Number.isFinite(value) ? value : 0;
};

/**
 * La parte del área del lienzo que no tapan la cabecera ni la barra inferior.
 * Las dos flotan encima, y EditorShell pone lo que tapan en `--header-offset`
 * y `--footer-height` (0 con las barras ocultas).
 */
const readFreeArea = (
  overlay: HTMLElement,
  stageArea: HTMLElement
): FreeArea => {
  const style = getComputedStyle(overlay);
  return {
    top: readPixels(style, "--header-offset"),
    bottom: stageArea.clientHeight - readPixels(style, "--footer-height"),
    width: stageArea.clientWidth,
  };
};

/**
 * Muestra la barra de acciones del elemento seleccionado debajo de su marco,
 * o encima si debajo no cabe (`placeSelectionBar`).
 *
 * Se ve mientras se ve el marco, salvo cuando se aprieta en el lienzo
 * (arrastrar, girar o escalar con las asas, pellizcar, desplazar): entonces se
 * oculta, y al soltar vuelve, ya en su sitio. Sigue al marco fuera de React,
 * como la vista: cada vez que Konva dibuja la capa del marco (zoom, deshacer,
 * un estilo nuevo…), se vuelve a colocar.
 */
const SelectionOverlay = ({
  transformerRef,
  stageAreaRef,
  children,
}: SelectionOverlayProps) => {
  const overlayRef = useRef<HTMLDivElement>(null);
  const [isShown, setIsShown] = useState(false);

  useEffect(() => {
    const transformer = transformerRef.current;
    const frameLayer = transformer?.getLayer();
    const stageArea = stageAreaRef.current;
    const overlay = overlayRef.current;
    if (!transformer || !frameLayer || !stageArea || !overlay) return;
    /** Punteros apretados en el lienzo (dedos, ratón o lápiz). */
    const pressedPointers = new Set<number>();

    const update = () => {
      const isFrameShown =
        transformer.visible() && transformer.nodes().length > 0;
      const shouldShow = isFrameShown && pressedPointers.size === 0;
      if (shouldShow) {
        const { x, y } = placeSelectionBar(
          transformer.getClientRect(),
          { width: overlay.offsetWidth, height: overlay.offsetHeight },
          readFreeArea(overlay, stageArea)
        );
        overlay.style.transform = `translate(${x}px, ${y}px)`;
      }
      setIsShown(shouldShow);
    };
    const onPointerDown = (event: PointerEvent) => {
      pressedPointers.add(event.pointerId);
      update();
    };
    // En la ventana: el puntero se puede soltar fuera del lienzo.
    const onPointerUp = (event: PointerEvent) => {
      if (pressedPointers.delete(event.pointerId)) update();
    };

    frameLayer.on("draw.selectionOverlay", update);
    stageArea.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    update();
    return () => {
      frameLayer.off("draw.selectionOverlay");
      stageArea.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [transformerRef, stageAreaRef]);

  return (
    <div
      ref={overlayRef}
      className={styles.overlay}
      data-hidden={!isShown || undefined}
      // Oculta: fuera del orden de Tab y de los lectores de pantalla.
      inert={!isShown}
    >
      {children}
    </div>
  );
};

export default SelectionOverlay;
