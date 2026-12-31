import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Ban,
  Binary,
  Focus,
  Loader,
  Mic,
  Shrink,
  Zap,
  createLucideIcon,
  type LucideIcon,
} from "lucide-react";
import type { SegmentedItem } from "../../../components/ui/Segmented";
import type {
  TextAnimation,
  TextAnimationId,
  TextAnimationSpeed,
  TextAnimationUnit,
} from "../../../editor/model/types";

/** El botón de la barra que abre la fila de animaciones, y la propia fila. */
export const ANIMATIONS_LABEL = "Animación";

/** Sin animación, en la fila. */
export const NO_ANIMATION = "none";

export type TextAnimationChoice = TextAnimationId | typeof NO_ANIMATION;

/** Con la que empieza un texto al que nunca se le puso una. */
export const DEFAULT_TEXT_ANIMATION: TextAnimation = {
  isEnabled: true,
  id: "pop",
  speed: "normal",
  unit: null,
  maxSeconds: 4,
  hasGrowingBox: false,
};

const SPEED_LABELS: Record<TextAnimationSpeed, string> = {
  slow: "Lenta",
  normal: "Normal",
  fast: "Rápida",
};

const UNIT_LABELS: Record<TextAnimationUnit, string> = {
  letter: "Letras",
  word: "Palabras",
  line: "Líneas",
};

/** Las opciones de un ajuste de «Fuente y estilo», en el orden de `labels`. */
const itemsOf = <T extends string>(labels: Record<T, string>) =>
  (Object.keys(labels) as T[]).map((value): SegmentedItem<T> => ({
    value,
    label: labels[value],
  }));

export const ANIMATION_SPEEDS = itemsOf(SPEED_LABELS);
export const ANIMATION_UNITS = itemsOf(UNIT_LABELS);

/** «Sin máximo», en «Duración máxima». */
export const NO_MAX_SECONDS = "none";

/** Lo que tarda en entrar un texto largo, como mucho, en segundos. */
export const ANIMATION_MAX_SECONDS: readonly SegmentedItem<string>[] = [
  ...[2, 4, 8].map((seconds) => ({
    value: String(seconds),
    label: `${seconds} s`,
    accessibleLabel: `${seconds} segundos`,
  })),
  { value: NO_MAX_SECONDS, label: "Sin máximo" },
];

/** Por qué no se puede elegir «Crece con el texto» con «Fondo líquido». */
export const FIXED_GOOEY_BOX_MESSAGE =
  "Con «Fondo líquido» la caja se queda fija: se funde con las de otros textos.";

/** Una «A» maciza, como la de «Filtros», que llega con prisa. */
export const TextAnimationIcon = createLucideIcon("text-animation", [
  [
    "path",
    {
      d: "M8.5 21 14 6h3l5.5 15h-3.4L18 17.7h-5L11.9 21Zm5.3-6h3.9l-1.95-5.6Z",
      fill: "currentColor",
      fillRule: "evenodd",
      stroke: "none",
      key: "letter",
    },
  ],
  ["path", { d: "M4 8h5M2 13h5M3.5 18h2", key: "speed" }],
]);

/** Una «T» con el cursor detrás. */
const TypewriterIcon = createLucideIcon("typewriter", [
  ["path", { d: "M4 7V5h10v2M9 5v14M7 19h4M19 4v16", key: "letter" }],
]);

/** Una flecha que salta y cae en la línea. */
const JumpIcon = createLucideIcon("jump", [
  [
    "path",
    { d: "M3 20C4 6 11 5 14 14M14 14l-4-1.5M14 14l2-4M18 20h3", key: "arrow" },
  ],
]);

/** Líneas que se van formando. */
const SoftIcon = createLucideIcon("soft", [
  ["path", { d: "M5 19h14M7 13h10M9.5 7h5", key: "lines" }],
]);

/** Una ola que se apaga. */
const WaveIcon = createLucideIcon("wave", [
  ["path", { d: "M2 13c2.5-7 5-7 7.5 0s5 7 7.5 0 3.5-4.5 5-2", key: "wave" }],
]);

/** El nombre y el icono de cada animación, en el orden de la fila. */
export const TEXT_ANIMATIONS: Record<
  TextAnimationChoice,
  { label: string; icon: LucideIcon }
> = {
  [NO_ANIMATION]: { label: "Sin animación", icon: Ban },
  typewriter: { label: "Máquina de escribir", icon: TypewriterIcon },
  pop: { label: "Pop", icon: Loader },
  jump: { label: "Salto", icon: JumpIcon },
  soft: { label: "Suave", icon: SoftIcon },
  reveal: { label: "Revelar", icon: ArrowUpFromLine },
  wave: { label: "Ola", icon: WaveIcon },
  drop: { label: "Caída", icon: ArrowDownToLine },
  impact: { label: "Impacto", icon: Zap },
  focus: { label: "Enfoque", icon: Focus },
  gather: { label: "Reunir", icon: Shrink },
  decode: { label: "Descifrar", icon: Binary },
  karaoke: { label: "Karaoke", icon: Mic },
};
