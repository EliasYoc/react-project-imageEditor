import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import {
  hasUnseenAnnouncement,
  saveAnnouncementAsSeen,
} from "../utils/seenAnnouncement";

interface ReleaseNotesState {
  /** Hay una novedad anunciada sin ver: el inicio muestra el aviso. */
  hasNews: boolean;
  /** Se abrió o se cerró el aviso: no vuelve a salir con esta novedad. */
  markAsSeen: () => void;
}

export const releaseNotesStore = createStore<ReleaseNotesState>()((set) => ({
  hasNews: hasUnseenAnnouncement(),
  markAsSeen: () => {
    saveAnnouncementAsSeen();
    set({ hasNews: false });
  },
}));

export const useReleaseNotesStore = <T>(
  selector: (state: ReleaseNotesState) => T
) => useStore(releaseNotesStore, selector);
