import { RefreshCw, SquareSquare } from "lucide-react";
import { useState } from "react";
import { Button } from "../../../../components/ui/Button";
import { Panel } from "../../../../components/ui/Panel";
import { Slider } from "../../../../components/ui/Slider";
import { InfoTooltip } from "../../../../components/ui/Tooltip";
import type { PhotoFrameElement } from "../../../../editor/model/types";
import { useFramePhoto } from "../../../../editor/stage/elementHooks";
import { useSheetInset } from "../../../../editor/stage/useSheetInset";
import {
  editorStore,
  useEditorStore,
} from "../../../../editor/store/editorStore";
import { selectEditingPhotoFrame } from "../../../../editor/store/selectors";
import { useFilePicker } from "../../../../hooks/useFilePicker";
import { DESKTOP_QUERY, useMediaQuery } from "../../../../hooks/useMediaQuery";
import { PHOTO_FRAME_TEXTS } from "../../constants/photoFrameTexts";
import { useFrameDraft } from "../../hooks/useFrameDraft";
import { changeFramePhoto } from "../../utils/changeFramePhoto";
import { editFrameCrop } from "../../utils/editFrameCrop";
import FrameColorPicker from "../FrameColorPicker/FrameColorPicker";
import FrameDateControls from "../FrameDateControls/FrameDateControls";
import FrameDesignPicker from "../FrameDesignPicker/FrameDesignPicker";
import FrameTitleField from "../FrameTitleField/FrameTitleField";
import PhotoFramePreview from "../PhotoFramePreview/PhotoFramePreview";
import styles from "./PhotoFramePanel.module.css";

const MAX_ZOOM = 3;

interface FrameControlsProps {
  frame: PhotoFrameElement;
  onChangePhoto: () => void;
}

/** Lo que hay dentro del panel, para el marco que se edita. */
const FrameControls = ({ frame, onChangePhoto }: FrameControlsProps) => {
  const photo = useFramePhoto(frame.src, frame.crop);
  const photoSize = useFrameDraft(frame.src);
  const { zoom } = frame.crop;

  return (
    <>
      <div className={styles.top}>
        <PhotoFramePreview frame={frame} photo={photo} photoSize={photoSize} />
        <div className={styles.field}>
          <FrameTitleField frame={frame} />
          <Button
            size="sm"
            className={styles.changePhoto}
            onClick={onChangePhoto}
          >
            <RefreshCw size={16} aria-hidden />
            {PHOTO_FRAME_TEXTS.changePhoto}
          </Button>
        </div>
      </div>
      <Slider
        label={PHOTO_FRAME_TEXTS.zoom}
        labelAction={
          <InfoTooltip label={PHOTO_FRAME_TEXTS.aboutMoving}>
            {PHOTO_FRAME_TEXTS.movingHelp}
          </InfoTooltip>
        }
        value={zoom}
        min={1}
        max={MAX_ZOOM}
        step={0.01}
        valueText={`${Math.round(zoom * 100)} %`}
        onChange={(next) => editFrameCrop(frame, { ...frame.crop, zoom: next })}
      />
      <FrameDateControls frame={frame} />
      <FrameColorPicker frame={frame} />
      <FrameDesignPicker frame={frame} photo={photo} />
    </>
  );
};

/**
 * El panel «Marco» de la foto que se edita: mover y acercar la foto, el
 * título, la fecha, el color y el marco. En el móvil, el documento se achica
 * encima de la hoja para que se vea.
 */
const PhotoFramePanel = () => {
  const frame = useEditorStore(selectEditingPhotoFrame);
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [body, setBody] = useState<HTMLDivElement | null>(null);
  useSheetInset(isDesktop ? null : body);
  // Fuera del panel: tiene que seguir montado mientras se elige la foto.
  const { openPicker, fileInput } = useFilePicker({
    accept: "image/*",
    onFile: changeFramePhoto,
  });

  return (
    <>
      <Panel
        open={frame !== null}
        onOpenChange={(open) =>
          !open && editorStore.getState().stopPhotoFrameEditing()
        }
        title={PHOTO_FRAME_TEXTS.panelTitle}
        icon={SquareSquare}
        isCompactSheet
      >
        {frame && (
          <div ref={setBody} className={styles.body}>
            <FrameControls
              // Al elegir otro marco, nada de lo que se estaba moviendo sigue.
              key={frame.id}
              frame={frame}
              onChangePhoto={openPicker}
            />
          </div>
        )}
      </Panel>
      {fileInput}
    </>
  );
};

export default PhotoFramePanel;
