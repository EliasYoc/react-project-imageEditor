import { useId, useState } from "react";
import { Button } from "../../../../components/ui/Button";
import { Checkbox } from "../../../../components/ui/Checkbox";
import { ColorPicker } from "../../../../components/ui/ColorPicker";
import { Section } from "../../../../components/ui/Section";
import { Segmented } from "../../../../components/ui/Segmented";
import { Slider } from "../../../../components/ui/Slider";
import { gradientToCss } from "../../../../editor/engine/fill/css";
import { supportsConicGradient } from "../../../../editor/engine/fill/paintFill";
import {
  COLOR_PRESETS,
  GRADIENT_PRESETS,
} from "../../../../editor/engine/fill/presets";
import {
  MAX_REPETITIONS,
  MIN_STOPS,
  removeStop,
  setStopColor,
} from "../../../../editor/engine/fill/stops";
import type {
  Backdrop,
  BackdropBlend,
  Fill,
  Gradient,
  GradientType,
  MeshGradient,
  RadialShape,
  Rgba,
} from "../../../../editor/model/types";
import { useEditorStore } from "../../../../editor/store/editorStore";
import styles from "./BackdropPanel.module.css";
import { MESH_PRESETS } from "../../constants/meshPresets";
import ColorPickerRow from "../ColorPickerRow/ColorPickerRow";
import GradientPreview from "../GradientPreview/GradientPreview";
import MeshEditor from "../MeshEditor/MeshEditor";
import { AngleDial } from "../../../../components/ui/AngleDial";
import {
  GradientStopsBar,
  useSelectedStop,
} from "../../../../components/ui/GradientStopsBar";
import { GradientPresets } from "../../../../components/ui/GradientPresets";

type Tab = "none" | "color" | "gradient";

const TABS: { value: Tab; label: string }[] = [
  { value: "none", label: "Ninguno" },
  { value: "color", label: "Color" },
  { value: "gradient", label: "Degradado" },
];

/** Forma del degradado: uno de color a color, o el de manchas. */
type Shape = GradientType | "mesh";

const SHAPES: { value: Shape; label: string }[] = [
  { value: "linear", label: "Lineal" },
  { value: "radial", label: "Radial" },
  { value: "conic", label: "Cónico" },
  { value: "mesh", label: "Manchas" },
];

const RADIAL_SHAPES: { value: RadialShape; label: string }[] = [
  { value: "ellipse", label: "Óvalo" },
  { value: "circle", label: "Círculo" },
];

const BLENDS: { blend: BackdropBlend; label: string }[] = [
  { blend: "source-over", label: "Normal" },
  { blend: "multiply", label: "Multiplicar" },
  { blend: "screen", label: "Trama" },
  { blend: "overlay", label: "Superponer" },
  { blend: "soft-light", label: "Luz suave" },
  { blend: "color", label: "Color" },
];

const DEFAULT_COLOR: Rgba = { r: 255, g: 255, b: 255, a: 1 };

const tabOf = (fill: Fill | null): Tab =>
  fill === null ? "none" : fill.kind === "color" ? "color" : "gradient";

/**
 * Capa de color o degradado. Sin foto ni video es el fondo del lienzo; con
 * uno de ellos se pone encima como un filtro (opacidad y modo de fusión), sin
 * reemplazarlo.
 *
 * Todo se aplica en vivo (el lienzo se ve detrás de la hoja) y cada ajuste es
 * un paso del historial: para volver atrás, se deshace.
 */
const BackdropPanel = () => {
  const backdrop = useEditorStore((state) => state.backdrop);
  // Lo que hay de fondo: una foto o un video (null en un lienzo en blanco).
  const backgroundName = useEditorStore((state) =>
    state.photo.video ? "video" : state.photo.source ? "foto" : null
  );
  const hasBackground = backgroundName !== null;
  const canvasSize = useEditorStore((state) => state.canvasSize);
  const setBackdrop = useEditorStore((state) => state.setBackdrop);
  const blendId = useId();
  const { fill } = backdrop;

  // Lo último elegido en cada pestaña, para no perderlo al cambiar de pestaña.
  const [lastColor, setLastColor] = useState<Rgba>(
    fill?.kind === "color" ? fill.color : DEFAULT_COLOR
  );
  const [lastGradient, setLastGradient] = useState<Gradient>(
    fill?.kind === "gradient" ? fill.gradient : GRADIENT_PRESETS[0].gradient
  );
  const [lastMesh, setLastMesh] = useState<MeshGradient>(
    fill?.kind === "mesh" ? fill.mesh : MESH_PRESETS[0].mesh
  );
  // Si en «Degradado» lo último elegido fueron las manchas, para volver a
  // ellas desde otra pestaña.
  const [isMeshLast, setIsMeshLast] = useState(fill?.kind === "mesh");
  const gradient = fill?.kind === "gradient" ? fill.gradient : lastGradient;
  const { selectedStop, selectStop } = useSelectedStop(gradient);

  const update = (patch: Partial<Backdrop>, mergeKey?: string) =>
    setBackdrop({ ...backdrop, ...patch }, mergeKey);

  const setColor = (color: Rgba, mergeKey?: string) => {
    setLastColor(color);
    update({ fill: { kind: "color", color } }, mergeKey);
  };

  const setGradient = (next: Gradient, mergeKey?: string) => {
    setLastGradient(next);
    setIsMeshLast(false);
    update({ fill: { kind: "gradient", gradient: next } }, mergeKey);
  };

  const setMesh = (next: MeshGradient, mergeKey?: string) => {
    setLastMesh(next);
    setIsMeshLast(true);
    update({ fill: { kind: "mesh", mesh: next } }, mergeKey);
  };

  const chooseTab = (tab: Tab) => {
    if (tab === tabOf(fill)) return;
    if (tab === "none") update({ fill: null });
    else if (tab === "color") setColor(lastColor);
    else if (isMeshLast) setMesh(lastMesh);
    else setGradient(lastGradient);
  };

  const chooseShape = (shape: Shape) => {
    if (shape === "mesh") setMesh(lastMesh);
    else setGradient({ ...gradient, type: shape });
  };

  const tab = tabOf(fill);
  const layerTitle =
    backgroundName === "video"
      ? "Sobre el video"
      : backgroundName === "foto"
        ? "Sobre la foto"
        : "Capa";

  return (
    <div className={styles.panel}>
      <Segmented
        label="Tipo de fondo"
        value={tabOf(fill)}
        onChange={chooseTab}
        items={TABS}
      />

      {tab === "none" && (
        <p className={styles.hint}>
          {backgroundName === "video" &&
            "El video se ve tal cual. Elige un color o un degradado para ponerlo encima como un filtro."}
          {backgroundName === "foto" &&
            "La foto se ve tal cual. Elige un color o un degradado para ponerlo encima como un filtro."}
          {!backgroundName &&
            "El lienzo es blanco. Elige un color o un degradado de fondo."}
        </p>
      )}

      {tab === "color" && fill?.kind === "color" && (
        <>
          <ColorPicker
            color={fill.color}
            onChange={(color) => setColor(color, "color")}
            hasAlpha
            swatches={COLOR_PRESETS}
          />
        </>
      )}

      {tab === "gradient" && (
        <Segmented
          label="Forma"
          size="sm"
          value={fill?.kind === "mesh" ? "mesh" : gradient.type}
          onChange={chooseShape}
          items={SHAPES}
        />
      )}

      {fill?.kind === "mesh" && (
        <MeshEditor
          mesh={fill.mesh}
          documentSize={canvasSize}
          onChange={setMesh}
        />
      )}

      {fill?.kind === "gradient" && (
        <>
          {gradient.type === "conic" && !supportsConicGradient() && (
            <p className={styles.hint}>
              Tu navegador no admite degradados cónicos: se muestra como radial.
            </p>
          )}

          <div className={styles.previewRow}>
            <GradientPreview
              gradient={gradient}
              documentSize={canvasSize}
              onCenterChange={(center) =>
                setGradient({ ...gradient, center }, "center")
              }
            />
          </div>

          <GradientStopsBar
            gradient={gradient}
            selectedId={selectedStop?.id ?? null}
            onSelect={selectStop}
            onChange={setGradient}
          />

          {selectedStop && (
            <div className={styles.stopEditor}>
              {/* Justo debajo de la barra de paradas, que es lo que quita. */}
              <Button
                size="sm"
                disabled={gradient.stops.length <= MIN_STOPS}
                onClick={() =>
                  setGradient(removeStop(gradient, selectedStop.id))
                }
              >
                Quitar parada
              </Button>
              <ColorPickerRow
                aside={
                  gradient.type === "radial" ? (
                    <Segmented
                      label="Forma del radial"
                      size="sm"
                      isVertical
                      value={gradient.radialShape ?? "ellipse"}
                      onChange={(radialShape) =>
                        setGradient({ ...gradient, radialShape })
                      }
                      items={RADIAL_SHAPES}
                    />
                  ) : (
                    <AngleDial
                      value={gradient.angle}
                      label={gradient.type === "conic" ? "Inicio" : "Ángulo"}
                      onChange={(angle) =>
                        setGradient({ ...gradient, angle }, "angle")
                      }
                    />
                  )
                }
              >
                <ColorPicker
                  color={selectedStop.color}
                  hasAlpha
                  onChange={(color) =>
                    setGradient(
                      setStopColor(gradient, selectedStop.id, color),
                      `stopColor:${selectedStop.id}`
                    )
                  }
                />
              </ColorPickerRow>
            </div>
          )}

          {gradient.type === "conic" && (
            <div className={styles.conicOptions}>
              <Slider
                label="Repeticiones"
                min={1}
                max={MAX_REPETITIONS}
                value={gradient.repetitions ?? 1}
                onChange={(repetitions) =>
                  setGradient({ ...gradient, repetitions }, "repetitions")
                }
              />
              <Checkbox
                label="Espejo"
                isChecked={gradient.isMirrored ?? false}
                onChange={(isMirrored) =>
                  setGradient({ ...gradient, isMirrored })
                }
              />
              <Checkbox
                label="Bordes duros"
                isChecked={gradient.hasHardEdges ?? false}
                onChange={(hasHardEdges) =>
                  setGradient({ ...gradient, hasHardEdges })
                }
              />
            </div>
          )}

          <GradientPresets
            presets={GRADIENT_PRESETS}
            toCss={(preset) => gradientToCss(preset.gradient)}
            minSize={48}
            onSelect={({ gradient: preset }) => {
              // Óvalo o círculo es una elección aparte: un preset no la cambia.
              setGradient({ ...preset, radialShape: gradient.radialShape });
              selectStop(preset.stops[0].id);
            }}
          />
        </>
      )}

      {fill && (
        <Section title={layerTitle} variant="subtle" className={styles.section}>
          <Slider
            label="Opacidad"
            min={5}
            max={100}
            value={Math.round(backdrop.opacity * 100)}
            valueText={`${Math.round(backdrop.opacity * 100)} %`}
            onChange={(value) => update({ opacity: value / 100 }, "opacity")}
          />
          {hasBackground && (
            <div className={styles.field}>
              <label htmlFor={blendId}>Modo de fusión</label>
              <select
                id={blendId}
                className={styles.select}
                value={backdrop.blend}
                onChange={(event) =>
                  update({ blend: event.target.value as BackdropBlend })
                }
              >
                {BLENDS.map(({ blend, label }) => (
                  <option key={blend} value={blend}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </Section>
      )}
    </div>
  );
};

export default BackdropPanel;
