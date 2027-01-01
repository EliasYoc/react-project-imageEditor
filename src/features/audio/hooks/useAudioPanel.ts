import { useEffect } from "react";
import { editorStore, useEditorStore } from "../../../editor/store/editorStore";
import { selectAudio } from "../../../editor/store/selectors";

/**
 * El panel del audio del documento: el panel Audio o, en un video, el de la
 * tarjeta. Sin audio (quitado, deshecho o un documento nuevo), se cierra.
 */
export const useAudioPanel = () => {
  const audio = useEditorStore(selectAudio);
  const isEditing = useEditorStore((state) => state.isEditingAudio);

  useEffect(() => {
    if (!audio) editorStore.getState().stopAudioEditing();
  }, [audio]);

  return {
    audio,
    isOpen: isEditing && audio !== null,
    onOpenChange: (open: boolean) => {
      if (!open) editorStore.getState().stopAudioEditing();
    },
  };
};
