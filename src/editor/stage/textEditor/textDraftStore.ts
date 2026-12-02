import { create } from "zustand";

interface TextDraft {
  /** El texto que se está editando. */
  id: string;
  text: string;
}

/**
 * Lo escrito en el editor de texto, aún sin guardar (se guarda al terminar).
 * Vive aquí y no dentro del editor para que la vista previa del panel
 * «Fuente y estilo» muestre también lo que se está escribiendo.
 */
const useTextDraftStore = create<{ draft: TextDraft | null }>(() => ({
  draft: null,
}));

/** Lo escrito en el texto `id`; null si no se edita o aún no se ha escrito nada. */
export const useTextDraft = (id: string) =>
  useTextDraftStore((state) =>
    state.draft?.id === id ? state.draft.text : null
  );

export const setTextDraft = (id: string, text: string) =>
  useTextDraftStore.setState({ draft: { id, text } });

export const clearTextDraft = () => useTextDraftStore.setState({ draft: null });
