import { ToggleGroup } from "radix-ui";
import { useEffect, useId, useRef } from "react";
import { ColorSwatches } from "../../../../components/ui/ColorSwatches";
import { Segmented } from "../../../../components/ui/Segmented";
import {
  MUSIC_CARD_COLOR_LIST,
  MUSIC_CARD_COLORS,
  type ListedMusicCardTone,
} from "../../../../editor/elements/musicCard/musicCardColors";
import { MUSIC_CARD_STYLES } from "../../../../editor/elements/musicCard/musicCardLayout";
import type {
  MusicCardStyle,
  MusicCardTone,
} from "../../../../editor/model/types";
import { keepAnimationsRunning } from "../../../../editor/stage/animationClock";
import {
  editorStore,
  useEditorStore,
} from "../../../../editor/store/editorStore";
import { selectMusicCard } from "../../../../editor/store/selectors";
import {
  MUSIC_CARD_COLOR_NAMES,
  MUSIC_CARD_STYLE_OPTIONS,
  MUSIC_CARD_TEXTS,
  MUSIC_CARD_TONE_LABELS,
  NO_MUSIC_CARD_OPTION,
} from "../../constants/musicCardOptions";
import { hideMusicCard, showMusicCard } from "../../utils/showMusicCard";
import styles from "./MusicCardPicker.module.css";

const NO_CARD = "none";
type PickerValue = MusicCardStyle | typeof NO_CARD;

const OPTIONS = [
  { value: NO_CARD, ...NO_MUSIC_CARD_OPTION },
  ...MUSIC_CARD_STYLES.map((style) => ({
    value: style,
    ...MUSIC_CARD_STYLE_OPTIONS[style],
  })),
];

const TONE_ITEMS = (
  Object.entries(MUSIC_CARD_TONE_LABELS) as [MusicCardTone, string][]
).map(([value, label]) => ({ value, label }));

const swatchesOf = (tone: ListedMusicCardTone) =>
  MUSIC_CARD_COLOR_LIST.map((color) => ({
    value: color,
    name: MUSIC_CARD_COLOR_NAMES[tone][color],
    background: MUSIC_CARD_COLORS[tone][color].background,
  }));

export interface MusicCardPickerProps {
  /** Su título, si comparte el panel con otras cosas. */
  heading?: string;
}

/**
 * Elegir el estilo de la tarjeta de la canción (o quitarla) y, con una puesta,
 * su color: el de la carátula o uno de la lista de «Claro» u «Oscuro». En el
 * panel Audio es una sección; en un video tiene su propio panel.
 */
const MusicCardPicker = ({ heading }: MusicCardPickerProps) => {
  const card = useEditorStore(selectMusicCard);
  const headingId = useId();
  const toneLabelId = useId();
  const sectionRef = useRef<HTMLElement>(null);

  // Con el panel abierto, las animaciones del lienzo se paran; la tarjeta
  // sigue moviéndose para ver cómo queda mientras se elige.
  const hasCard = card !== null;
  useEffect(() => {
    if (hasCard) return keepAnimationsRunning();
  }, [hasCard]);

  const pick = (value: PickerValue) => {
    if (value === NO_CARD) {
      hideMusicCard();
      return;
    }
    // La tarjeta nueva sale donde no la tapa este panel.
    const panel = sectionRef.current?.closest('[role="dialog"]');
    void showMusicCard(value, panel?.getBoundingClientRect() ?? null);
  };

  return (
    <section
      ref={sectionRef}
      className={styles.picker}
      aria-labelledby={heading && headingId}
    >
      {heading && (
        <h3 id={headingId} className={styles.heading}>
          {heading}
        </h3>
      )}
      <ToggleGroup.Root
        type="single"
        aria-labelledby={heading && headingId}
        aria-label={heading ? undefined : MUSIC_CARD_TEXTS.panelTitle}
        className={styles.styles}
        value={card?.style ?? NO_CARD}
        // Volver a pulsar el elegido no lo deselecciona (llegaría "").
        onValueChange={(next) => next && pick(next as PickerValue)}
      >
        {OPTIONS.map(({ value, label, icon: Icon }) => (
          <ToggleGroup.Item key={value} value={value} className={styles.style}>
            <span className={styles.tile}>
              <Icon aria-hidden="true" />
            </span>
            <span className={styles.label}>{label}</span>
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
      {card && (
        <div className={styles.toneRow}>
          <span
            id={toneLabelId}
            className={styles.toneLabel}
            aria-hidden="true"
          >
            {MUSIC_CARD_TEXTS.tone}
          </span>
          <Segmented
            label={MUSIC_CARD_TEXTS.tone}
            value={card.tone}
            items={TONE_ITEMS}
            size="sm"
            className={styles.tones}
            onChange={(tone) =>
              editorStore.getState().editElement(card.id, { tone })
            }
          />
        </div>
      )}
      {card && card.tone !== "cover" && (
        <ColorSwatches
          labelledBy={toneLabelId}
          swatches={swatchesOf(card.tone)}
          value={card.color}
          className={styles.colors}
          onChange={(color) =>
            editorStore.getState().editElement(card.id, { color })
          }
        />
      )}
    </section>
  );
};

export default MusicCardPicker;
