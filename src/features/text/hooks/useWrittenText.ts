import { useMemo } from "react";
import type { TextElement } from "../../../editor/model/types";
import { useTextDraft } from "../../../editor/stage/textEditor/textDraftStore";

/**
 * El texto con lo que se está escribiendo en él, aunque aún no se haya guardado
 * (se guarda al terminar).
 */
export const useWrittenText = (text: TextElement): TextElement => {
  const draft = useTextDraft(text.id);
  return useMemo(
    () => (draft === null ? text : { ...text, text: draft }),
    [text, draft]
  );
};
