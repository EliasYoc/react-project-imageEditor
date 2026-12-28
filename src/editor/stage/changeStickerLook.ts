import { nextInList } from "../../lib/nextInList";
import { MUSIC_CARD_STYLES } from "../elements/musicCard/musicCardLayout";
import { PHOTO_FRAME_DESIGNS } from "../elements/photoFrame/drawPhotoFrame";
import { DATE_DESIGNS, TIME_DESIGNS } from "../elements/timeDate/timeDateTones";
import { WEATHER_DESIGNS } from "../elements/weather/weatherDesigns";
import type { EditorElement } from "../model/types";
import { editorStore } from "../store/editorStore";
import { photoFrameDesignPatch } from "./editPhotoFrame";
import { editTimeDate } from "./editTimeDate";

/**
 * Tocar un sticker ya seleccionado lo pasa a su siguiente diseño, sin mover
 * su centro. La notificación alterna Claro y Oscuro: su tipo (Éxito, Error…)
 * es parte del mensaje. Cada toque es un paso del historial. Una imagen no
 * tiene diseños: no hace nada.
 */
export const changeStickerLook = (element: EditorElement) => {
  const { editElement, editNotification, setMusicCardStyle } =
    editorStore.getState();
  switch (element.whatTask) {
    case "musicCard":
      setMusicCardStyle(nextInList(MUSIC_CARD_STYLES, element.style));
      break;
    case "weather":
      editElement(element.id, {
        design: nextInList(WEATHER_DESIGNS, element.design),
      });
      break;
    case "time":
      editTimeDate(element, {
        design: nextInList(TIME_DESIGNS, element.design),
      });
      break;
    case "date":
      editTimeDate(element, {
        design: nextInList(DATE_DESIGNS, element.design),
      });
      break;
    case "photoFrame":
      editElement(
        element.id,
        photoFrameDesignPatch(
          element,
          nextInList(PHOTO_FRAME_DESIGNS, element.design)
        )
      );
      break;
    case "notification":
      editNotification(element.id, {
        theme: element.theme === "light" ? "dark" : "light",
      });
      break;
  }
};
