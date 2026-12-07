import { Plus, Shuffle, Trash2 } from "lucide-react";
import { ToggleGroup } from "radix-ui";
import { useEffect, useState, type CSSProperties } from "react";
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
  removeBlob,
  shuffleBlobs,
  updateBlob,
} from "../../../../editor/engine/fill/mesh";
import { keepAnimationsRunning } from "../../../../editor/stage/animationClock";
import { rgbaToCss } from "../../../../editor/model/color";
import type {
  MeshGradient,
  MeshMotion,
  Rgba,
  Size,
} from "../../../../editor/model/types";
import { classNames } from "../../../../lib/classNames";
import { createId } from "../../../../lib/createId";
import { MESH_PRESETS } from "../../constants/meshPresets";
import MeshPreview from "../MeshPreview/MeshPreview";
import styles from "./MeshEditor.module.css";

interface MeshEditorProps {
  mesh: MeshGradient;
  /** Tamaño del documento (la vista previa tiene sus proporciones). */
  documentSize: Size;
  /** `mergeKey`: los cambios seguidos con la misma clave son un solo paso del historial. */
  onChange: (mesh: MeshGradient, mergeKey?: string) => void;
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

/**
 * Editor del degradado de manchas: la vista previa para moverlas, una fila
 * con el color base y cada mancha para elegir qué se edita (tocar una abre su
 * color en un globo), los ajustes de la elegida, los de todas y los presets.
 */
const MeshEditor = ({ mesh, documentSize, onChange }: MeshEditorProps) => {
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
      <Segmented<Movement>
        label="Movimiento"
        size="sm"
        value={isAnimated ? "animated" : "still"}
        onChange={(movement) =>
          changeMotion({ isAnimated: movement === "animated" })
        }
        items={MOVEMENTS}
      />

      <GradientPresets
        presets={MESH_PRESETS}
        toCss={(preset) => meshToCss(preset.mesh, SQUARE)}
        minSize={48}
        isScrollable
        onSelect={(preset) => {
          // Un preset cambia las manchas, no si se mueven ni cuánto.
          onChange({ ...preset.mesh, motion: mesh.motion });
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

      {isAnimated && (
        <p className={styles.hint}>
          La vista previa no se anima: el degradado animado solo se ve en el
          lienzo.
        </p>
      )}

      <div className={styles.colors}>
        <ToggleGroup.Root
          type="single"
          aria-label="Colores"
          value={selectedValue}
          // Volver a pulsar la elegida no la deselecciona (llegaría "").
          onValueChange={(value) => value && setSelectedId(value)}
          className={styles.swatches}
        >
          <ToggleGroup.Item
            value={BASE}
            aria-label="Color base"
            title="Color base"
            className={classNames(styles.swatch, styles.base)}
            style={swatchStyle(mesh.base)}
            onClick={(event) => openColorOf(BASE, event.currentTarget)}
          />
          {mesh.blobs.map((blob, index) => (
            <ToggleGroup.Item
              key={blob.id}
              value={blob.id}
              aria-label={`Mancha ${index + 1}`}
              title={`Mancha ${index + 1}`}
              className={styles.swatch}
              style={swatchStyle({ ...blob.color, a: 1 })}
              onClick={(event) => openColorOf(blob.id, event.currentTarget)}
            />
          ))}
        </ToggleGroup.Root>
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

      <div className={styles.shuffleRow}>
        <IconButton
          icon={Shuffle}
          aria-label="Mezclar"
          onClick={() => onChange(shuffleBlobs(mesh))}
        />
      </div>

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
                min={0}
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
                min={0}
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
              min={0}
              max={100}
              value={percent(mesh.motion.speed)}
              valueText={`${percent(mesh.motion.speed)} %`}
              // Espacio que no se parte: «0 %» no se corta entre dos líneas.
              description="Lo rápido que se mueven todas las manchas. En 0&nbsp;% no se mueve ninguna."
              onChange={(value) =>
                changeMotion({ speed: value / 100 }, "meshSpeed")
              }
              onDraggingChange={setAdjusting}
            />
            <Slider
              label="Recorrido"
              min={0}
              max={100}
              value={percent(mesh.motion.travel)}
              valueText={`${percent(mesh.motion.travel)} %`}
              description="Lo lejos que se alejan todas las manchas. En 0&nbsp;% no se mueve ninguna."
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
