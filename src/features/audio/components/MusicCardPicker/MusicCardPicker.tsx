import { ToggleGroup } from "radix-ui";
import { useEffect, useId, useRef } from "react";
import { Segmented } from "../../../../components/ui/Segmented";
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

/**
 * «Tarjeta en el lienzo», en el panel Audio: elegir el estilo de la tarjeta
 * de la canción (o quitarla) y, con una puesta, su color.
 */
const MusicCardPicker = () => {
  const card = useEditorStore(selectMusicCard);
  const headingId = useId();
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
      aria-labelledby={headingId}
    >
      <h3 id={headingId} className={styles.heading}>
        {MUSIC_CARD_TEXTS.heading}
      </h3>
      <ToggleGroup.Root
        type="single"
        aria-labelledby={headingId}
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
          <span className={styles.toneLabel} aria-hidden="true">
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
    </section>
  );
};

export default MusicCardPicker;
