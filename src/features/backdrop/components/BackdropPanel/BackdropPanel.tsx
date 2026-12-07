import { useEffect, useId, useState } from "react";
import { DESKTOP_QUERY, useMediaQuery } from "../../../../hooks/useMediaQuery";
import { Checkbox } from "../../../../components/ui/Checkbox";
import { ColorPicker } from "../../../../components/ui/ColorPicker";
import { ColorPopover } from "../../../../components/ui/ColorPopover";
import { Section } from "../../../../components/ui/Section";
import { Segmented } from "../../../../components/ui/Segmented";
import { Slider } from "../../../../components/ui/Slider";
import { gradientToCss } from "../../../../editor/engine/fill/css";
import { supportsConicGradient } from "../../../../editor/engine/fill/paintFill";
import {
  COLOR_PRESETS,
  DEFAULT_GRADIENTS,
  GRADIENT_PRESETS,
} from "../../../../editor/engine/fill/presets";
import {
  MAX_REPETITIONS,
  setStopColor,
} from "../../../../editor/engine/fill/stops";
import type {
  Backdrop,
  BackdropBlend,
  Fill,
  Gradient,
  GradientType,
  MeshGradient,
  PhotoFilter,
  RadialShape,
  Rgba,
} from "../../../../editor/model/types";
import { FilterEditor, useFilterMemory } from "../../../filters";
import { PHOTO_FILTERS } from "../../../../editor/engine/filters/definitions";
import { isSameGradient } from "../../../../editor/engine/fill/compare";
import { setAdjusting } from "../../../../components/ui/adjusting";
import { useEditorStore } from "../../../../editor/store/editorStore";
import { classNames } from "../../../../lib/classNames";
import styles from "./BackdropPanel.module.css";
import { DEFAULT_MESH } from "../../constants/meshPresets";
import { ResetButton } from "../../../../components/ui/ResetButton";
import GradientPreview from "../GradientPreview/GradientPreview";
import MeshEditor from "../MeshEditor/MeshEditor";
import { AngleDial } from "../../../../components/ui/AngleDial";
import {
  GradientStopsBar,
  useSelectedStop,
} from "../../../../components/ui/GradientStopsBar";
import { GradientPresets } from "../../../../components/ui/GradientPresets";

type Tab = "none" | "color" | "gradient" | "filter";

const TABS: { value: Tab; label: string }[] = [
  { value: "none", label: "Ninguno" },
  { value: "color", label: "Color" },
  { value: "gradient", label: "Degradado" },
];

/** Los filtros solo existen con una foto de fondo. */
const PHOTO_TABS: { value: Tab; label: string }[] = [
  ...TABS,
  { value: "filter", label: "Filtros" },
];

/** Forma del degradado: uno de color a color, o el de manchas. */
type Shape = GradientType | "mesh";

/** El nombre de cada forma: en el selector y en los grupos de presets. */
const SHAPE_LABELS: Record<Shape, string> = {
  linear: "Lineal",
  radial: "Radial",
  conic: "Cónico",
  mesh: "Manchas",
};

// Manchas va aparte, a la derecha de las otras tres: no es un degradado de color a color.
const SHAPES = (["linear", "radial", "conic", "mesh"] as const).map(
  (value) => ({
    value,
    label: SHAPE_LABELS[value],
    isApart: value === "mesh",
  })
);

/**
 * Cómo deja la capa «Restablecer» (junto con la forma): opaca y en modo
 * normal, como al empezar.
 */
const DEFAULT_LAYER = {
  opacity: 1,
  blend: "source-over",
} satisfies Partial<Backdrop>;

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

const TAB_OF_FILL: Record<Fill["kind"], Tab> = {
  color: "color",
  gradient: "gradient",
  mesh: "gradient",
  filter: "filter",
};

const tabOf = (fill: Fill | null): Tab =>
  fill === null ? "none" : TAB_OF_FILL[fill.kind];

/**
 * Solo los degradados tienen slider de opacidad: el color ya trae su
 * transparencia en el selector, y un filtro se aplica entero. Sin slider, la
 * capa queda opaca (para no arrastrar una opacidad que ya no se puede ver
 * ni cambiar).
 */
const HAS_OPACITY: Record<Fill["kind"], boolean> = {
  color: false,
  gradient: true,
  mesh: true,
  filter: false,
};

/** Todas las capas se funden con el fondo, menos algún filtro (ver `hasBlendMode`). */
const hasBlendModeOf = (fill: Fill | null) =>
  fill?.kind !== "filter" || PHOTO_FILTERS[fill.filter.id].hasBlendMode;

/**
 * Capa de color o degradado. Sin foto ni video es el fondo del lienzo; con
 * uno de ellos se pone encima como un filtro (modo de fusión y, los degradados, opacidad), sin
 * reemplazarlo. Con una foto, la capa puede ser también la foto con un
 * filtro de foto (pestaña Filtros).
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
  // La copia de la foto del lienzo: la que filtran los filtros.
  const photo = useEditorStore((state) => state.photo.preview);
  const canvasSize = useEditorStore((state) => state.canvasSize);
  const setBackdrop = useEditorStore((state) => state.setBackdrop);
  const blendId = useId();
  const { fill } = backdrop;

  // Lo último elegido en cada pestaña, para no perderlo al cambiar de pestaña.
  const [lastColor, setLastColor] = useState<Rgba>(
    fill?.kind === "color" ? fill.color : DEFAULT_COLOR
  );
  const [lastGradient, setLastGradient] = useState<Gradient>(
    fill?.kind === "gradient" ? fill.gradient : DEFAULT_GRADIENTS.linear
  );
  const [lastMesh, setLastMesh] = useState<MeshGradient>(
    fill?.kind === "mesh" ? fill.mesh : DEFAULT_MESH
  );
  // Si en «Degradado» lo último elegido fueron las manchas, para volver a
  // ellas desde otra pestaña.
  const [isMeshLast, setIsMeshLast] = useState(fill?.kind === "mesh");
  // La capa (opacidad y modo de fusión) que se deja en cada relleno: Color,
  // Filtros y Manchas tienen la suya, y Lineal, Radial y Cónico comparten
  // una. La del que se ve está en el fondo; aquí se guarda al dejarlo, para
  // devolvérsela al volver.
  const [savedLayer, setSavedLayer] = useState<
    Record<Fill["kind"], Pick<Backdrop, "opacity" | "blend">>
  >({
    color: DEFAULT_LAYER,
    gradient: DEFAULT_LAYER,
    mesh: DEFAULT_LAYER,
    filter: DEFAULT_LAYER,
  });
  const filterMemory = useFilterMemory(
    fill?.kind === "filter" ? fill.filter : null
  );
  const gradient = fill?.kind === "gradient" ? fill.gradient : lastGradient;
  const { selectedStop, selectStop } = useSelectedStop(gradient);
  // La parada con el selector de color abierto, y su elemento (al que apunta).
  const [openStop, setOpenStop] = useState<{
    stopId: string;
    element: HTMLElement;
  } | null>(null);

  // Con el foco en «Modo de fusión», el panel se aparta (como al arrastrar la
  // opacidad) y se ve el lienzo entero mientras se prueban los modos.
  const [isBlendFocused, setIsBlendFocused] = useState(false);
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const focusBlend = (isFocused: boolean) => {
    setIsBlendFocused(isFocused);
    setAdjusting(isFocused);
  };
  // Si el panel se cierra con el foco en el select, no llega el blur.
  useEffect(() => () => setAdjusting(false), []);

  const update = (patch: Partial<Backdrop>, mergeKey?: string) =>
    setBackdrop({ ...backdrop, ...patch }, mergeKey);

  const setColor = (color: Rgba, mergeKey?: string) => {
    setLastColor(color);
    update({ fill: { kind: "color", color }, opacity: 1 }, mergeKey);
  };

  /** Lo recuerda para volver a él desde otra pestaña, y devuelve su relleno. */
  const rememberGradient = (next: Gradient) => {
    setLastGradient(next);
    setIsMeshLast(false);
    return { kind: "gradient", gradient: next } as const;
  };

  const rememberMesh = (next: MeshGradient) => {
    setLastMesh(next);
    setIsMeshLast(true);
    return { kind: "mesh", mesh: next } as const;
  };

  const setGradient = (next: Gradient, mergeKey?: string) =>
    update({ fill: rememberGradient(next) }, mergeKey);

  const setMesh = (next: MeshGradient, mergeKey?: string) =>
    update({ fill: rememberMesh(next) }, mergeKey);

  /** Con un filtro, la capa queda opaca y, si no tiene «Modo de fusión», en modo normal. */
  const filterLayer = (filter: PhotoFilter, blend: BackdropBlend) => ({
    opacity: 1,
    blend: PHOTO_FILTERS[filter.id].hasBlendMode ? blend : "source-over",
  });

  const setFilter = (next: PhotoFilter, mergeKey?: string) => {
    filterMemory.remember(next);
    update(
      {
        fill: { kind: "filter", filter: next },
        ...filterLayer(next, backdrop.blend),
      },
      mergeKey
    );
  };

  /** Guarda la capa del relleno que se va a dejar. */
  const saveCurrentLayer = () => {
    if (!fill) return;
    const { kind } = fill;
    const { opacity, blend } = backdrop;
    setSavedLayer((saved) => ({ ...saved, [kind]: { opacity, blend } }));
  };

  /** Pasa a Color desde otra pestaña, con su modo de fusión. */
  const showColor = () =>
    update({
      fill: { kind: "color", color: lastColor },
      opacity: 1,
      blend: savedLayer.color.blend,
    });

  /** Pasa a Filtros desde otra pestaña, con su modo de fusión. */
  const showFilter = () => {
    const next = filterMemory.lastFilter;
    filterMemory.remember(next);
    update({
      fill: { kind: "filter", filter: next },
      ...filterLayer(next, savedLayer.filter.blend),
    });
  };

  /** Pasa a un degradado de color a color (desde Manchas u otra pestaña), con su capa. */
  const showGradient = (next: Gradient) => {
    saveCurrentLayer();
    update({ fill: rememberGradient(next), ...savedLayer.gradient });
  };

  /** Pasa a las manchas (desde otra forma u otra pestaña), con su capa. */
  const showMesh = (next: MeshGradient) => {
    saveCurrentLayer();
    update({ fill: rememberMesh(next), ...savedLayer.mesh });
  };

  const chooseTab = (tab: Tab) => {
    if (tab === tabOf(fill)) return;
    saveCurrentLayer();
    if (tab === "none") update({ fill: null });
    else if (tab === "color") showColor();
    else if (tab === "filter") showFilter();
    else if (isMeshLast) showMesh(lastMesh);
    else showGradient(lastGradient);
  };

  const isLayerAtStart =
    backdrop.opacity === DEFAULT_LAYER.opacity &&
    backdrop.blend === DEFAULT_LAYER.blend;

  /**
   * A lo que vuelve «Restablecer»: el preset elegido como es (sus colores,
   * paradas y ángulo), en la forma que tenga ahora. Sin preset elegido, el
   * primero de esa forma.
   */
  const chosenPreset = GRADIENT_PRESETS.find(
    (preset) => preset.id === gradient.presetId
  );
  const gradientAtStart: Gradient = {
    ...(chosenPreset?.gradient ?? DEFAULT_GRADIENTS[gradient.type]),
    type: gradient.type,
    presetId: gradient.presetId,
  };
  const isGradientAtStart =
    isLayerAtStart && isSameGradient(gradient, gradientAtStart);

  const resetGradient = () => {
    update({ fill: rememberGradient(gradientAtStart), ...DEFAULT_LAYER });
    selectStop(gradientAtStart.stops[0].id);
  };

  const resetMesh = (initial: MeshGradient) =>
    update({ fill: rememberMesh(initial), ...DEFAULT_LAYER });

  const resetFilter = (initial: PhotoFilter) => {
    filterMemory.remember(initial);
    update({ fill: { kind: "filter", filter: initial }, ...DEFAULT_LAYER });
  };

  const chooseShape = (shape: Shape) => {
    if (shape === "mesh") return showMesh(lastMesh);
    const next = { ...gradient, type: shape };
    // Entre Lineal, Radial y Cónico la capa no cambia.
    if (fill?.kind === "gradient") setGradient(next);
    else showGradient(next);
  };

  const tab = tabOf(fill);
  const hasOpacity = fill !== null && HAS_OPACITY[fill.kind];
  // El modo de fusión solo tiene sentido sobre una foto o un video.
  const hasBlendMode = hasBackground && hasBlendModeOf(fill);
  const layerTitle =
    backgroundName === "video"
      ? "Sobre el video"
      : backgroundName === "foto"
        ? "Sobre la foto"
        : "Capa";

  return (
    <div className={styles.panel}>
      {/* Pequeño, como «Forma»: las cuatro pestañas de una foto no cabían en
          el panel (362 px en «md», 270 en «sm»). */}
      <Segmented
        label="Tipo de fondo"
        size="sm"
        value={tabOf(fill)}
        onChange={chooseTab}
        items={photo ? PHOTO_TABS : TABS}
      />

      {tab === "none" && (
        <p className={styles.hint}>
          {backgroundName === "video" &&
            "El video se ve tal cual. Elige un color o un degradado para ponerlo encima como un filtro."}
          {backgroundName === "foto" &&
            "La foto se ve tal cual. Elige un color o un degradado para ponerlo encima, o aplícale un filtro."}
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
            // Al arrastrar, el panel se aparta y se ve el lienzo entero.
            onDraggingChange={setAdjusting}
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

      {fill?.kind === "filter" && photo && (
        <FilterEditor
          filter={fill.filter}
          photo={photo}
          filterOf={filterMemory.filterOf}
          onChange={setFilter}
          onReset={resetFilter}
          isLayerAtStart={isLayerAtStart}
        />
      )}

      {fill?.kind === "mesh" && (
        <MeshEditor
          mesh={fill.mesh}
          documentSize={canvasSize}
          onChange={setMesh}
          onReset={resetMesh}
          isLayerAtStart={isLayerAtStart}
        />
      )}

      {fill?.kind === "gradient" && (
        <>
          <GradientPresets
            presets={GRADIENT_PRESETS}
            toCss={(preset) => gradientToCss(preset.gradient)}
            minSize={48}
            isScrollable
            groupOf={(preset) => SHAPE_LABELS[preset.gradient.type]}
            onSelect={({ id, gradient: preset }) => {
              // Óvalo o círculo es una elección aparte: un preset no la cambia.
              setGradient({
                ...preset,
                radialShape: gradient.radialShape,
                presetId: id,
              });
              selectStop(preset.stops[0].id);
            }}
          />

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

          <div className={styles.previewActions}>
            {gradient.type === "radial" && (
              <Segmented
                label="Forma del radial"
                size="sm"
                value={gradient.radialShape ?? "ellipse"}
                onChange={(radialShape) =>
                  setGradient({ ...gradient, radialShape })
                }
                items={RADIAL_SHAPES}
              />
            )}
            <ResetButton
              confirmTitle="¿Restablecer el degradado?"
              onReset={resetGradient}
              disabled={isGradientAtStart}
            />
          </div>

          <p className={classNames(styles.hint, styles.stopsHint)}>
            Toca la barra de colores para añadir una parada. Selecciona una
            parada para cambiar su color.
          </p>
          <GradientStopsBar
            gradient={gradient}
            selectedId={selectedStop?.id ?? null}
            onSelect={selectStop}
            onChange={setGradient}
            onStopClick={(stopId, element) => {
              selectStop(stopId);
              setOpenStop({ stopId, element });
            }}
          />

          {selectedStop && (
            <ColorPopover
              label={`Color de la parada ${gradient.stops.indexOf(selectedStop) + 1}`}
              // Si la parada ya no existe (p. ej. al deshacer), se cierra.
              anchor={
                openStop?.stopId === selectedStop.id ? openStop.element : null
              }
              onClose={() => setOpenStop(null)}
              color={selectedStop.color}
              hasAlpha
              onChange={(color) =>
                setGradient(
                  setStopColor(gradient, selectedStop.id, color),
                  `stopColor:${selectedStop.id}`
                )
              }
            />
          )}

          {gradient.type !== "radial" && (
            <div className={styles.shapeControl}>
              <AngleDial
                value={gradient.angle}
                label={gradient.type === "conic" ? "Inicio" : "Ángulo"}
                onChange={(angle) =>
                  setGradient({ ...gradient, angle }, "angle")
                }
              />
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
        </>
      )}

      {fill && (hasOpacity || hasBlendMode) && (
        <Section title={layerTitle} variant="subtle" className={styles.section}>
          {hasOpacity && (
            <Slider
              label="Opacidad"
              min={5}
              max={100}
              value={Math.round(backdrop.opacity * 100)}
              valueText={`${Math.round(backdrop.opacity * 100)} %`}
              onChange={(value) => update({ opacity: value / 100 }, "opacity")}
              // Al arrastrarla, el panel se aparta y se ve el lienzo entero.
              onDraggingChange={setAdjusting}
            />
          )}
          {hasBlendMode && (
            <div
              className={styles.field}
              // Lo único del panel que queda a la vista al apartarse.
              data-dragging={isBlendFocused || undefined}
            >
              <label htmlFor={blendId}>Modo de fusión</label>
              <select
                id={blendId}
                className={styles.select}
                value={backdrop.blend}
                onFocus={() => focusBlend(true)}
                onBlur={() => focusBlend(false)}
                onChange={(event) => {
                  update({ blend: event.target.value as BackdropBlend });
                  // En escritorio, elegido un modo, el panel vuelve (al
                  // perder el foco). En el móvil se queda apartado hasta
                  // tocar fuera.
                  if (isDesktop) event.currentTarget.blur();
                }}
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
