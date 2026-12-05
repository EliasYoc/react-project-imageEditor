import { useEffect, useEffectEvent } from "react";
import { uiStore } from "../../../app/uiStore";
import type { PhotoFilterId } from "../../../editor/model/types";
import { editorStore } from "../../../editor/store/editorStore";
import { isTypingTarget } from "../../../lib/isTypingTarget";
import {
  getFilterShortcut,
  neighborFilter,
  type FilterShortcut,
} from "../utils/getFilterShortcut";

interface FilterShortcutActions {
  /** Sin WebGL la pestaña solo explica por qué: no hay nada que elegir. */
  isEnabled: boolean;
  currentId: PhotoFilterId;
  chooseFilter: (id: PhotoFilterId) => void;
  toggleComparing: () => void;
  togglePause: () => void;
}

/** Controles que ya usan las flechas: con el foco en ellos, son suyas. */
const ARROW_CONTROLS = [
  "slider",
  "radio",
  "radiogroup",
  "tab",
  "menu",
  "menuitem",
  "listbox",
  "option",
  "toolbar",
]
  .map((role) => `[role="${role}"]`)
  .join(", ");

const usesArrows = (target: EventTarget | null) =>
  target instanceof Element && target.closest(ARROW_CONTROLS) !== null;

/** Si la tecla es de otra cosa: de un texto, de otro diálogo o de un control. */
const belongsElsewhere = (event: KeyboardEvent, shortcut: FilterShortcut) =>
  event.defaultPrevented ||
  event.isComposing ||
  isTypingTarget(event.target) ||
  // Mientras se abre o se exporta algo no se toca el documento.
  editorStore.getState().status !== "idle" ||
  // Otro diálogo (exportar, la lista de atajos) encima del panel.
  uiStore.getState().dialog !== null ||
  (shortcut.type === "step" && usesArrows(event.target));

/**
 * Los atajos de la pestaña Filtros (ver `getFilterShortcut`): solo mientras
 * se ve la pestaña, que monta el hook.
 */
export const useFilterShortcuts = (actions: FilterShortcutActions) => {
  const run = useEffectEvent((shortcut: FilterShortcut) => {
    switch (shortcut.type) {
      case "choose":
        return actions.chooseFilter(shortcut.id);
      case "step":
        return actions.chooseFilter(
          neighborFilter(actions.currentId, shortcut.direction)
        );
      case "compare":
        return actions.toggleComparing();
      case "pause":
        return actions.togglePause();
    }
  });

  const { isEnabled } = actions;
  useEffect(
    function listenToFilterShortcuts() {
      if (!isEnabled) return;
      const onKeyDown = (event: KeyboardEvent) => {
        const shortcut = getFilterShortcut(event);
        if (!shortcut || belongsElsewhere(event, shortcut)) return;
        // Las flechas no desplazan el panel.
        event.preventDefault();
        run(shortcut);
      };
      window.addEventListener("keydown", onKeyDown);
      return () => window.removeEventListener("keydown", onKeyDown);
    },
    [isEnabled]
  );
};
