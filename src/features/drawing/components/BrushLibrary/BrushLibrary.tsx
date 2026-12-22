import { EllipsisVertical } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, IconButton } from "../../../../components/ui/Button";
import { CardSection } from "../../../../components/ui/CardSection";
import { ChoiceMenu } from "../../../../components/ui/Menu";
import { Segmented } from "../../../../components/ui/Segmented";
import {
  BRUSH_PRESETS,
  BRUSH_PRESET_IDS,
  usesStampShape,
  type BrushKind,
} from "../../../../editor/engine/brushes/presets";
import { preloadBrushPapers } from "../../../../editor/engine/brushes/grainPapers";
import type { StampShape } from "../../../../editor/model/types";
import { useEditorStore } from "../../../../editor/store/editorStore";
import {
  selectBrushPresetId,
  selectBrushShape,
  selectLastDrawPresetId,
} from "../../../../editor/store/selectors";
import { BRUSH_ICONS } from "../../constants/brushIcons";
import {
  BRUSH_COLLECTION_ITEMS,
  brushCollectionOf,
  type BrushCollection,
} from "../../constants/brushCollections";
import styles from "./BrushLibrary.module.css";
import BrushPreview from "../BrushPreview/BrushPreview";
import BrushSettingsPanel from "../BrushSettingsPanel/BrushSettingsPanel";
import { STAMP_SHAPE_OPTIONS } from "../../constants/stampShapes";

const SECTIONS: { kind: BrushKind; title: string }[] = [
  { kind: "draw", title: "Dibujo" },
  { kind: "eraser", title: "Borradores" },
];

/**
 * Los presets de una sección. Los de dibujo, solo los del grupo elegido; los
 * borradores salen en los dos grupos.
 */
const presetsOf = (kind: BrushKind, collection: BrushCollection) =>
  BRUSH_PRESET_IDS.filter(
    (id) =>
      BRUSH_PRESETS[id].kind === kind &&
      (kind === "eraser" || brushCollectionOf(id) === collection)
  );

/**
 * Biblioteca de pinceles: los ajustes del pincel actual, el grupo de
 * pinceles («Básicos» o «Realistas») y, debajo, sus presets por secciones con
 * una vista previa real de su trazo.
 *
 * Elegir un preset no cierra la hoja: así se pueden probar varios y ajustar
 * el elegido sin volver a abrirla. Al abrirla, muestra el grupo del último
 * pincel de dibujo (también si ahora se está borrando).
 *
 * El pincel de formas tiene además un botón de "más opciones" en su tarjeta
 * para elegir la figura que estampa.
 */
const BrushLibrary = () => {
  const currentId = useEditorStore(selectBrushPresetId);
  const shape = useEditorStore(selectBrushShape);
  const lastDrawId = useEditorStore(selectLastDrawPresetId);
  const setBrushPreset = useEditorStore((state) => state.setBrushPreset);
  const setBrushShape = useEditorStore((state) => state.setBrushShape);
  const [collection, setCollection] = useState(() =>
    brushCollectionOf(lastDrawId)
  );
  // Al abrir la biblioteca, antes de elegir un pincel que pinta sobre papel:
  // así suele haber llegado cuando se dibuja con él.
  useEffect(preloadBrushPapers, []);

  return (
    <div className={styles.library}>
      <BrushSettingsPanel />
      <Segmented
        label="Grupo de pinceles"
        size="sm"
        value={collection}
        onChange={setCollection}
        items={BRUSH_COLLECTION_ITEMS}
      />
      {SECTIONS.map(({ kind, title }) => (
        <CardSection
          key={kind}
          title={title}
          headingLevel={3}
          gridClassName={styles.grid}
        >
          {presetsOf(kind, collection).map((id) => {
            const Icon = BRUSH_ICONS[id];
            const { name } = BRUSH_PRESETS[id];
            const card = (
              <Button
                key={id}
                className={styles.preset}
                aria-pressed={id === currentId}
                onClick={() => setBrushPreset(id)}
              >
                <BrushPreview presetId={id} />
                <span className={styles.name}>
                  <Icon aria-hidden="true" className={styles.icon} />
                  {name}
                </span>
              </Button>
            );
            if (!usesStampShape(id)) return card;
            // El botón de opciones va al lado de la tarjeta, no dentro: un
            // botón no puede contener otro.
            return (
              <div key={id} className={styles.card}>
                {card}
                <ChoiceMenu
                  trigger={
                    <IconButton
                      icon={EllipsisVertical}
                      aria-label={`Más opciones de ${name}`}
                      title="Más opciones"
                      className={styles.more}
                    />
                  }
                  label="Forma"
                  value={shape}
                  onChange={(next: StampShape) => {
                    setBrushShape(next);
                    // Elegir una figura es querer pintar con ella.
                    setBrushPreset(id);
                  }}
                  options={STAMP_SHAPE_OPTIONS}
                />
              </div>
            );
          })}
        </CardSection>
      ))}
    </div>
  );
};

export default BrushLibrary;
