import { Accessibility, AutoScroller } from "@dnd-kit/dom";
import { RestrictToElement } from "@dnd-kit/dom/modifiers";
import {
  DragDropProvider,
  PointerSensor,
  type DragEndEvent,
} from "@dnd-kit/react";
import { isSortable, useSortable } from "@dnd-kit/react/sortable";
import { Plus, Shuffle, Trash2 } from "lucide-react";
import { ToggleGroup } from "radix-ui";
import {
  useEffect,
  useId,
  useState,
  type CSSProperties,
  type ComponentProps,
  type KeyboardEvent,
} from "react";
import { IconButton } from "../../../../components/ui/Button";
import type { ColorPickerProps } from "../../../../components/ui/ColorPicker";
import { ColorPopover } from "../../../../components/ui/ColorPopover";
import { GradientPresets } from "../../../../components/ui/GradientPresets";
import { setAdjusting } from "../../../../components/ui/adjusting";
import { Section } from "../../../../components/ui/Section";
import { Segmented } from "../../../../components/ui/Segmented";
import { Slider } from "../../../../components/ui/Slider";
import { meshToCss } from "../../../../editor/engine/fill/css";
import {
  MAX_BLOBS,
  MIN_BLOBS,
  addBlob,
  moveBlob,
  removeBlob,
  shuffleBlobs,
  updateBlob,
} from "../../../../editor/engine/fill/mesh";
import { keepAnimationsRunning } from "../../../../editor/stage/animationClock";
import { rgbaToCss } from "../../../../editor/model/color";
import type {
  MeshBlob,
  MeshGradient,
  MeshMotion,
  Rgba,
  Size,
} from "../../../../editor/model/types";
import { classNames } from "../../../../lib/classNames";
import { createId } from "../../../../lib/createId";
import { DEFAULT_MESH, MESH_PRESETS } from "../../constants/meshPresets";
import { ResetButton } from "../../../../components/ui/ResetButton";
import {
  MIN_MOTION_SPEED,
  MIN_MOTION_TRAVEL,
  STILL_MOTION,
} from "../../../../editor/engine/fill/meshMotion";
import { isDeepEqual } from "../../../../lib/isDeepEqual";
import MeshMotionHelp from "../MeshMotionHelp/MeshMotionHelp";
import MeshPreview from "../MeshPreview/MeshPreview";
import styles from "./MeshEditor.module.css";

interface MeshEditorProps {
  mesh: MeshGradient;
  /** Tamaño del documento (la vista previa tiene sus proporciones). */
  documentSize: Size;
  /** `mergeKey`: los cambios seguidos con la misma clave son un solo paso del historial. */
  onChange: (mesh: MeshGradient, mergeKey?: string) => void;
  /** «Restablecer»: las manchas de partida (el panel restablece también la capa). */
  onReset: (mesh: MeshGradient) => void;
  /** La capa (opacidad y modo de fusión) está como empieza. */
  isLayerAtStart: boolean;
}

/** Valor de la fila de colores que elige el color base (no es una mancha). */
const BASE = "base";

/** Las casillas de los presets son cuadradas. */
const SQUARE: Size = { width: 1, height: 1 };

type Movement = "still" | "animated";

const MOVEMENTS = [
  { value: "still", label: "Estático" },
  { value: "animated", label: "Animado" },
] as const;

const percent = (value: number) => Math.round(value * 100);

const swatchStyle = (color: Rgba) =>
  ({ "--swatch-color": rgbaToCss(color) }) as CSSProperties;

type DragDropProviderProps = ComponentProps<typeof DragDropProvider>;

/**
 * Las muestras se arrastran con el ratón o el dedo (en el móvil, tras
 * mantenerlas pulsadas, para que el panel se pueda desplazar). Sin el sensor
 * de teclado de dnd kit: empieza a arrastrar con Intro y Espacio, que aquí
 * abren el color. Con el teclado se mueven con Ctrl + flechas.
 */
const SENSORS: DragDropProviderProps["sensors"] = [PointerSensor];

/**
 * Sin dos plugins de dnd kit:
 * - El de accesibilidad: cambia el rol de las muestras («draggable», en
 *   inglés) y lee avisos en inglés con el id interno de la mancha. Las
 *   muestras ya tienen su nombre y su descripción.
 * - El que desplaza el panel al llevar el puntero a su borde: la fila es
 *   horizontal y cabe entera, y al desplazarse el panel la muestra se iba
 *   arriba o abajo con él.
 */
const PLUGINS: DragDropProviderProps["plugins"] = (defaults) =>
  defaults.filter(
    (plugin) => plugin !== Accessibility && plugin !== AutoScroller
  );

/**
 * La muestra que se arrastra no sale de su fila. La fila mide lo mismo de
 * alto que una muestra, así que solo se mueve en horizontal. La fila es el
 * padre de la muestra (dnd kit no la saca de ahí al arrastrarla).
 */
const MODIFIERS: DragDropProviderProps["modifiers"] = [
  RestrictToElement.configure({
    element: (operation) => operation.source?.element?.parentElement ?? null,
  }),
];

/** Los atajos que mueven la muestra con el foco: Ctrl (⌘ en Mac) + flechas. */
const REORDER_KEYS: Record<string, -1 | 1> = { ArrowLeft: -1, ArrowRight: 1 };

const reorderStepOf = (event: KeyboardEvent) =>
  event.ctrlKey || event.metaKey ? REORDER_KEYS[event.key] : undefined;

interface BlobSwatchProps {
  blob: MeshBlob;
  index: number;
  /** El id de la descripción que explica cómo cambiar el orden. */
  descriptionId: string | undefined;
  onOpenColor: (element: HTMLElement) => void;
  /** Mueve la mancha un sitio a la izquierda (-1) o a la derecha (1). */
  onStep: (step: -1 | 1) => void;
}

/**
 * La muestra de una mancha: tocarla la elige y abre su color, y arrastrarla
 * la cambia de sitio en la lista (la de la derecha se pinta encima).
 */
const BlobSwatch = ({
  blob,
  index,
  descriptionId,
  onOpenColor,
  onStep,
}: BlobSwatchProps) => {
  const { ref } = useSortable({ id: blob.id, index });

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = reorderStepOf(event);
    if (!step) return;
    // Sin que Radix mueva también el foco a la muestra de al lado.
    event.preventDefault();
    onStep(step);
  };

  return (
    <ToggleGroup.Item
      ref={ref}
      value={blob.id}
      aria-label={`Mancha ${index + 1}`}
      aria-describedby={descriptionId}
      aria-keyshortcuts="Control+ArrowLeft Control+ArrowRight"
      title={`Mancha ${index + 1}`}
      className={styles.swatch}
      style={swatchStyle({ ...blob.color, a: 1 })}
      onClick={(event) => onOpenColor(event.currentTarget)}
      onKeyDown={handleKeyDown}
    />
  );
};

/**
 * Editor del degradado de manchas: la vista previa para moverlas, una fila
 * con el color base y cada mancha para elegir qué se edita (tocar una abre su
 * color en un globo), los ajustes de la elegida, los de todas y los presets.
 */
const MeshEditor = ({
  mesh,
  documentSize,
  onChange,
  onReset,
  isLayerAtStart,
}: MeshEditorProps) => {
  const [selectedId, setSelectedId] = useState(mesh.blobs[0].id);
  // Si la elegida ya no existe (se quitó, o se eligió un preset), la primera.
  const selectedBlob =
    selectedId === BASE
      ? null
      : (mesh.blobs.find((blob) => blob.id === selectedId) ?? mesh.blobs[0]);
  const selectedValue = selectedBlob?.id ?? BASE;
  // La muestra con el selector de color abierto, y su elemento (al que apunta).
  const [openColor, setOpenColor] = useState<{
    value: string;
    element: HTMLElement;
  } | null>(null);

  const openColorOf = (value: string, element: HTMLElement) => {
    setSelectedId(value);
    setOpenColor({ value, element });
  };

  const changeBlob = (
    id: string,
    patch: Parameters<typeof updateBlob>[2],
    mergeKey: string
  ) => onChange(updateBlob(mesh, id, patch), `${mergeKey}:${id}`);

  const changeMotion = (patch: Partial<MeshMotion>, mergeKey?: string) =>
    onChange({ ...mesh, motion: { ...mesh.motion, ...patch } }, mergeKey);

  // Con un panel abierto, las animaciones se pausan; las manchas animadas
  // no: hay que verlas moverse mientras se ajustan.
  const { isAnimated } = mesh.motion;
  useEffect(() => {
    if (isAnimated) return keepAnimationsRunning();
  }, [isAnimated]);

  const orderHintId = useId();
  // Con una sola mancha no hay orden que cambiar.
  const canReorder = mesh.blobs.length > 1;

  /** Cambia de sitio una mancha: es un paso del historial. */
  const reorderBlob = (from: number, to: number) => {
    const reordered = moveBlob(mesh, from, to);
    if (reordered !== mesh) onChange(reordered);
  };

  const handleDragEnd = ({ operation, canceled }: DragEndEvent) => {
    const { source } = operation;
    if (canceled || !isSortable(source)) return;
    reorderBlob(source.initialIndex, source.index);
  };

  /**
   * A lo que vuelve «Restablecer»: el preset elegido como es, con la
   * velocidad y el recorrido de todas al 50 %. Sin preset elegido, el
   * primero. Si se animaban, se siguen animando: es una elección aparte,
   * como al elegir un preset.
   */
  const chosenPreset = MESH_PRESETS.find(
    (preset) => preset.id === mesh.presetId
  );
  const meshAtStart: MeshGradient = {
    ...(chosenPreset?.mesh ?? DEFAULT_MESH),
    motion: { ...STILL_MOTION, isAnimated },
    presetId: mesh.presetId,
  };
  const isAtStart = isLayerAtStart && isDeepEqual(mesh, meshAtStart);

  const resetMesh = () => {
    onReset(meshAtStart);
    setSelectedId(meshAtStart.blobs[0].id);
  };

  const addSelectedCopy = () => {
    const id = createId();
    onChange(
      addBlob(mesh, selectedBlob ?? mesh.blobs[mesh.blobs.length - 1], id)
    );
    setSelectedId(id);
  };

  // El color de la mancha elegida es opaco (su intensidad hace de
  // transparencia); el color base sí puede ser transparente.
  const colorPickerProps: ColorPickerProps = selectedBlob
    ? {
        color: selectedBlob.color,
        onChange: (color) =>
          changeBlob(selectedBlob.id, { color }, "blobColor"),
      }
    : {
        color: mesh.base,
        hasAlpha: true,
        onChange: (base) => onChange({ ...mesh, base }, "meshBase"),
      };

  return (
    <>
      <GradientPresets
        presets={MESH_PRESETS}
        toCss={(preset) => meshToCss(preset.mesh, SQUARE)}
        minSize={48}
        isScrollable
        onSelect={(preset) => {
          // Un preset cambia las manchas, no si se mueven ni cuánto.
          onChange({
            ...preset.mesh,
            motion: mesh.motion,
            presetId: preset.id,
          });
          setSelectedId(preset.mesh.blobs[0].id);
        }}
      />

      <div className={styles.previewRow}>
        <MeshPreview
          mesh={mesh}
          documentSize={documentSize}
          selectedBlob={selectedBlob}
          onSelect={setSelectedId}
          onMove={(id, center) => changeBlob(id, { center }, "blobCenter")}
        />
      </div>

      {/* El movimiento, «Mezclar» y Restablecer, en una fila debajo de la vista previa. */}
      <div className={styles.motionRow}>
        <Segmented<Movement>
          label="Movimiento"
          size="sm"
          value={isAnimated ? "animated" : "still"}
          onChange={(movement) =>
            changeMotion({ isAnimated: movement === "animated" })
          }
          items={MOVEMENTS}
        />
        <IconButton
          icon={Shuffle}
          aria-label="Mezclar"
          onClick={() => onChange(shuffleBlobs(mesh))}
        />
        <ResetButton
          confirmTitle="¿Restablecer las manchas?"
          onReset={resetMesh}
          disabled={isAtStart}
        />
      </div>

      {isAnimated && (
        <p className={styles.hint}>
          La vista previa no se anima: el degradado animado solo se ve en el
          lienzo.
        </p>
      )}

      <div className={styles.colors}>
        <DragDropProvider
          sensors={SENSORS}
          plugins={PLUGINS}
          modifiers={MODIFIERS}
          onDragEnd={handleDragEnd}
        >
          <ToggleGroup.Root
            type="single"
            aria-label="Colores"
            value={selectedValue}
            // Volver a pulsar la elegida no la deselecciona (llegaría "").
            onValueChange={(value) => value && setSelectedId(value)}
            className={styles.swatches}
          >
            {/* El color base no se mueve: siempre queda debajo de todo. */}
            <ToggleGroup.Item
              value={BASE}
              aria-label="Color base"
              title="Color base"
              className={classNames(styles.swatch, styles.base)}
              style={swatchStyle(mesh.base)}
              onClick={(event) => openColorOf(BASE, event.currentTarget)}
            />
            {mesh.blobs.map((blob, index) => (
              <BlobSwatch
                key={blob.id}
                blob={blob}
                index={index}
                descriptionId={canReorder ? orderHintId : undefined}
                onOpenColor={(element) => openColorOf(blob.id, element)}
                onStep={(step) => reorderBlob(index, index + step)}
              />
            ))}
          </ToggleGroup.Root>
        </DragDropProvider>
        <IconButton
          icon={Plus}
          size="sm"
          aria-label="Añadir mancha"
          disabled={mesh.blobs.length >= MAX_BLOBS}
          onClick={addSelectedCopy}
        />
        {/* Con el color base elegido no hay mancha que quitar. */}
        <IconButton
          icon={Trash2}
          size="sm"
          aria-label="Quitar mancha"
          disabled={!selectedBlob || mesh.blobs.length <= MIN_BLOBS}
          onClick={() =>
            selectedBlob && onChange(removeBlob(mesh, selectedBlob.id))
          }
        />
      </div>

      {canReorder && (
        <p id={orderHintId} className={styles.hint}>
          Arrastra un color para cambiar el orden: el de más a la derecha se
          pinta encima de los demás.
        </p>
      )}

      <ColorPopover
        label={
          selectedBlob
            ? `Color de la mancha ${mesh.blobs.indexOf(selectedBlob) + 1}`
            : "Color base"
        }
        // Si la muestra ya no existe (se quitó, o al deshacer), se cierra.
        anchor={openColor?.value === selectedValue ? openColor.element : null}
        onClose={() => setOpenColor(null)}
        {...colorPickerProps}
      />

      {selectedBlob && (
        <div className={styles.blobEditor}>
          <Slider
            label="Tamaño"
            min={2}
            max={60}
            value={percent(selectedBlob.size)}
            valueText={`${percent(selectedBlob.size)} %`}
            onChange={(value) =>
              changeBlob(selectedBlob.id, { size: value / 100 }, "blobSize")
            }
          />
          <Slider
            label="Intensidad"
            min={5}
            max={100}
            value={percent(selectedBlob.intensity)}
            valueText={`${percent(selectedBlob.intensity)} %`}
            onChange={(value) =>
              changeBlob(
                selectedBlob.id,
                { intensity: value / 100 },
                "blobIntensity"
              )
            }
          />
          {isAnimated && (
            <>
              <Slider
                label="Velocidad"
                min={percent(MIN_MOTION_SPEED)}
                max={100}
                value={percent(selectedBlob.speed)}
                valueText={`${percent(selectedBlob.speed)} %`}
                description="Lo rápido que esta mancha se mueve alrededor de su sitio."
                onChange={(value) =>
                  changeBlob(
                    selectedBlob.id,
                    { speed: value / 100 },
                    "blobSpeed"
                  )
                }
                // El movimiento solo se ve en el lienzo: el panel se aparta.
                onDraggingChange={setAdjusting}
              />
              <Slider
                label="Recorrido"
                min={percent(MIN_MOTION_TRAVEL)}
                max={100}
                value={percent(selectedBlob.travel)}
                valueText={`${percent(selectedBlob.travel)} %`}
                description="Lo lejos que esta mancha se aleja de su sitio."
                onChange={(value) =>
                  changeBlob(
                    selectedBlob.id,
                    { travel: value / 100 },
                    "blobTravel"
                  )
                }
                onDraggingChange={setAdjusting}
              />
            </>
          )}
        </div>
      )}

      <Section
        title="Todas las manchas"
        variant="subtle"
        className={styles.section}
        // La ayuda explica Velocidad y Recorrido: solo están si se anima.
        titleAction={isAnimated ? <MeshMotionHelp /> : undefined}
      >
        <Slider
          label="Difuminado"
          min={0}
          max={100}
          value={percent(mesh.blur)}
          valueText={`${percent(mesh.blur)} %`}
          onChange={(value) =>
            onChange({ ...mesh, blur: value / 100 }, "meshBlur")
          }
        />
        <Slider
          label="Grano"
          min={0}
          max={100}
          value={percent(mesh.grain)}
          valueText={`${percent(mesh.grain)} %`}
          onChange={(value) =>
            onChange({ ...mesh, grain: value / 100 }, "meshGrain")
          }
          // El grano es fino: se ve en el lienzo, con el panel apartado.
          onDraggingChange={setAdjusting}
        />
        {isAnimated && (
          <>
            <Slider
              label="Velocidad"
              min={percent(MIN_MOTION_SPEED)}
              max={100}
              value={percent(mesh.motion.speed)}
              valueText={`${percent(mesh.motion.speed)} %`}
              onChange={(value) =>
                changeMotion({ speed: value / 100 }, "meshSpeed")
              }
              onDraggingChange={setAdjusting}
            />
            <Slider
              label="Recorrido"
              min={percent(MIN_MOTION_TRAVEL)}
              max={100}
              value={percent(mesh.motion.travel)}
              valueText={`${percent(mesh.motion.travel)} %`}
              onChange={(value) =>
                changeMotion({ travel: value / 100 }, "meshTravel")
              }
              onDraggingChange={setAdjusting}
            />
          </>
        )}
      </Section>
    </>
  );
};

export default MeshEditor;
