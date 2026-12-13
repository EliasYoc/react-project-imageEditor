import { ChevronsLeftRight } from "lucide-react";
import { Slider } from "radix-ui";
import type { CSSProperties, KeyboardEvent } from "react";
import { documentRectOnScreen } from "../../../../editor/engine/viewport";
import {
  moveComparisonLine,
  useComparisonStore,
} from "../../../../editor/stage/comparisonStore";
import { StageOverlayPortal } from "../../../../editor/stage/StageOverlayPortal";
import { useViewStore } from "../../../../editor/stage/viewStore";
import { useEditorStore } from "../../../../editor/store/editorStore";
import styles from "./ComparisonOverlay.module.css";

/**
 * El paso del slider, en % del ancho: fino, para que la línea siga al
 * puntero sin saltos aunque la foto se vea grande.
 */
const POINTER_STEP = 0.1;

/** Lo que mueven la línea las flechas (en %); con Mayús, diez veces más. */
const KEY_STEP = 1;

const KEY_DIRECTIONS: Partial<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowDown: -1,
  ArrowRight: 1,
  ArrowUp: 1,
};

/**
 * La línea de Comparar, encima de la foto: a su izquierda se ve la foto
 * original (el lienzo recorta el filtro, ver `useComparisonClip`) y a su
 * derecha, el filtro. Arriba, junto a la línea, «Original» y el nombre del
 * filtro.
 *
 * Es un slider de Radix del tamaño de la foto en pantalla: se arrastra desde
 * cualquier punto de ella y, con el teclado, con las flechas. Mientras se
 * compara no se dibuja sobre la foto.
 */
const ComparisonOverlay = ({ filterName }: { filterName: string }) => {
  const split = useComparisonStore((state) => state.split);
  const view = useViewStore((state) => state.view);
  const stageHeight = useViewStore((state) => state.stageSize.height);
  const canvasSize = useEditorStore((state) => state.canvasSize);
  const photo = documentRectOnScreen(canvasSize, view);
  const percent = split * 100;

  const moveWithKeys = (event: KeyboardEvent) => {
    const direction = KEY_DIRECTIONS[event.key];
    if (!direction) return;
    // Radix movería la línea un `POINTER_STEP`: casi nada.
    event.preventDefault();
    const step = event.shiftKey ? KEY_STEP * 10 : KEY_STEP;
    moveComparisonLine((percent + direction * step) / 100);
  };

  // Para el CSS, que calcula qué parte de la foto no tapan las barras.
  const photoPlacement = {
    left: photo.left,
    top: photo.top,
    width: photo.width,
    height: photo.height,
    "--photo-top": `${photo.top}px`,
    "--photo-height": `${photo.height}px`,
    "--stage-height": `${stageHeight}px`,
  } as CSSProperties;

  return (
    <StageOverlayPortal>
      <Slider.Root
        className={styles.root}
        style={photoPlacement}
        min={0}
        max={100}
        step={POINTER_STEP}
        value={[percent]}
        onValueChange={([next]) => moveComparisonLine(next / 100)}
        onKeyDown={moveWithKeys}
      >
        <Slider.Thumb
          className={styles.line}
          aria-label="Línea de comparación"
          aria-valuetext={`${Math.round(percent)} %`}
        >
          <span className={styles.label} data-side="original">
            Original
          </span>
          <span className={styles.label} data-side="filter">
            {filterName}
          </span>
          <span className={styles.handle}>
            <ChevronsLeftRight aria-hidden="true" />
          </span>
        </Slider.Thumb>
      </Slider.Root>
    </StageOverlayPortal>
  );
};

export default ComparisonOverlay;
