import {
  ensureMusicCardFonts,
  loadMusicCardCover,
} from "../../../editor/elements/musicCard/musicCardAssets";
import { MUSIC_CARD_SIZES } from "../../../editor/elements/musicCard/musicCardSizes";
import type { Insets } from "../../../editor/engine/viewport";
import type { MusicCardStyle, Point, Size } from "../../../editor/model/types";
import { editorStore } from "../../../editor/store/editorStore";
import { selectMusicCard } from "../../../editor/store/selectors";
import {
  documentPointAtViewCenter,
  documentSizeInView,
  viewStore,
  type ViewState,
} from "../../../editor/stage/viewStore";

/** Cuánto ocupa una tarjeta nueva de lo que se ve del documento, como mucho. */
const NEW_CARD_FRACTION = 0.7;

const visibleSurface = ({ stageSize, insets }: ViewState) =>
  Math.max(0, stageSize.width - insets.left - insets.right) *
  Math.max(0, stageSize.height - insets.top - insets.bottom);

/**
 * La vista sin lo que tapa el panel abierto (`panel`, en píxeles de la
 * ventana): la hoja de abajo en el móvil o el panel de la derecha en el
 * escritorio, el que deje más lienzo a la vista. El lienzo empieza arriba a
 * la izquierda de la ventana (la cabecera va encima): sus píxeles son los de
 * la ventana.
 */
const viewBesidePanel = (state: ViewState, panel: DOMRect): ViewState => {
  const { width, height } = state.stageSize;
  const withInsets = (insets: Insets) => ({ ...state, insets });
  const above = withInsets({
    ...state.insets,
    bottom: Math.max(state.insets.bottom, height - panel.top),
  });
  const beside = withInsets({
    ...state.insets,
    right: Math.max(state.insets.right, width - panel.left),
  });
  return visibleSurface(above) >= visibleSurface(beside) ? above : beside;
};

/** El centro más cercano a `center` con el que una caja de `size` cabe en el documento. */
const centerInsideDocument = (center: Point, size: Size, document: Size) => {
  const clampAxis = (value: number, side: number, documentSide: number) =>
    side >= documentSide
      ? documentSide / 2
      : Math.min(documentSide - side / 2, Math.max(side / 2, value));
  return {
    x: clampAxis(center.x, size.width, document.width),
    y: clampAxis(center.y, size.height, document.height),
  };
};

/**
 * Dónde va una tarjeta nueva y con qué escala: en el centro de lo que se ve,
 * con el 70 % del ancho visible y sin pasarse del 70 % del alto. Si así se
 * saliera del documento (con la hoja del móvil abierta, solo se ve su parte
 * de arriba), se acerca lo justo para quedar dentro: lo de fuera no se
 * exportaría.
 */
const newCardPlacement = (style: MusicCardStyle, panel: DOMRect | null) => {
  const state = viewStore.getState();
  const view = panel ? viewBesidePanel(state, panel) : state;
  const visible = documentSizeInView(view);
  const { width, height } = MUSIC_CARD_SIZES[style];
  const scale = Math.min(
    (visible.width * NEW_CARD_FRACTION) / width,
    (visible.height * NEW_CARD_FRACTION) / height
  );
  const center = centerInsideDocument(
    documentPointAtViewCenter(view),
    { width: width * scale, height: height * scale },
    editorStore.getState().canvasSize
  );
  return { center, scale };
};

/**
 * Pone la tarjeta de la canción con ese estilo o, si ya está, se lo cambia.
 * Una nueva sale en el centro de lo que se ve junto al panel abierto
 * (`panel`), seleccionada y en modo Texto, para moverla enseguida. Antes se
 * preparan la carátula y las fuentes: así sale entera desde el primer
 * momento.
 */
export const showMusicCard = async (
  style: MusicCardStyle,
  panel: DOMRect | null = null
) => {
  const state = editorStore.getState();
  if (selectMusicCard(state)) {
    state.setMusicCardStyle(style);
    return;
  }
  if (!state.audio) return;
  await Promise.all([
    state.audio.cover && loadMusicCardCover(state.audio.cover),
    ensureMusicCardFonts(),
  ]);
  const { addMusicCard, setMode } = editorStore.getState();
  const id = addMusicCard({ style, ...newCardPlacement(style, panel) });
  if (id) setMode("text");
};

/** Quita la tarjeta de la canción, si está («Sin tarjeta»). */
export const hideMusicCard = () => {
  const state = editorStore.getState();
  const card = selectMusicCard(state);
  if (card) state.removeElement(card.id);
};
