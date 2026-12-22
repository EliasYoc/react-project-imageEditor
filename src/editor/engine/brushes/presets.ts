import type { BrushPresetId, StampShape } from "../../model/types";
import type { AngleDrift } from "./angleDrift";
import type { PaperName } from "./grainPapers";
import type { GrainTipShape } from "./grainTip";
import type { PressureRange } from "./pressure";

/** Modo de fusión con el que el trazo se compone sobre su capa. */
export type BrushBlend = "source-over" | "multiply" | "destination-out";

/**
 * La capa en que se guarda el trazo (ver `layers.ts`): la de pintura,
 * encima de la foto, o la del resaltador, que se multiplica con ella.
 */
export type BrushLayer = "paint" | "highlight";

export type BrushKind = "draw" | "eraser";

/** Ajustes que el usuario puede cambiar (cada preset recuerda los suyos). */
export interface BrushDefaults {
  /** Diámetro en píxeles del documento. */
  size: number;
  /** Opacidad del trazo completo, de 0 a 1. */
  opacity: number;
  /** Estabilización del trazo, de 0 (nada) a 1 (máxima). */
  stabilizer: number;
}

/** Forma de la punta de los pinceles de sellos. */
export type TipShape =
  /** Círculo: dureza 1 = borde nítido, 0 = muy difuminado. */
  | { shape: "round"; hardness: number }
  /** Salpicadura de gotas de varios tamaños (spray, `spatterTip.ts`). */
  | { shape: "spatter" }
  /** Figura rellena (pincel de formas): la figura la guarda cada trazo. */
  | { shape: "stamp" }
  /**
   * Tubo de neón: un halo difuso del color del trazo y, encima, un núcleo
   * blanco. `core` = diámetro del núcleo respecto al del sello. `landing` =
   * opacidad del halo del primer sello: con la de los demás, que se acumulan,
   * un toque sin arrastrar casi no brillaría.
   */
  | { shape: "glow"; core: number; landing: number }
  /**
   * La mancha de los pinceles realistas (`grainTip.ts`): una forma de gota,
   * con el borde roto y motas. Gira con el sello.
   */
  | { shape: "blot"; blot: GrainTipShape };

/** Figuras que se pueden estampar ("mix" elige una de estas en cada sello). */
export type StampFigure = Exclude<StampShape, "mix">;

export const STAMP_FIGURES: readonly StampFigure[] = [
  "circle",
  "square",
  "triangle",
  "star",
];

interface BasePreset {
  id: BrushPresetId;
  name: string;
  kind: BrushKind;
  blend: BrushBlend;
  /** Sin ella, la capa de pintura. */
  layer?: BrushLayer;
  defaults: BrushDefaults;
}

/**
 * Punta plana: un rectángulo del ancho del pincel. `ratio` = alto / ancho;
 * `angle`, su giro en grados. El trazo sale grueso o fino según la dirección.
 */
export interface FlatTip {
  shape: "flat";
  ratio: number;
  angle: number;
}

/**
 * Motor de tinta: el trazo es la zona que recorre la punta, rellena de una
 * vez, con el borde nítido.
 */
export interface InkPreset extends BasePreset {
  engine: "ink";
  tip: { shape: "round" } | FlatTip;
  sizePressure: PressureRange;
  /**
   * Con dedo o ratón, la presión se simula con la velocidad del puntero
   * (`simulatedPressure.ts`). Si no, el trazo sale con su presión máxima.
   */
  simulatesPressure: boolean;
  /** Longitud de la punta afilada al terminar, en tamaños de pincel. */
  taperEnd: number;
}

/**
 * Cómo se reparten los sellos por el recorrido y cómo cambian con la presión
 * y al azar: lo que usa `planDabs`, común a los motores de sellos y de grano.
 */
export interface DabParams {
  /** Distancia entre sellos, en proporción al tamaño del sello. */
  spacing: number;
  /**
   * Cuánto deja cada sello (0–1). En el motor de grano, cuánto deja una
   * pasada entera (ver `GrainPreset`).
   */
  flow: number;
  sizePressure: PressureRange;
  /** La opacidad del sello (en el motor de grano, su intensidad). */
  opacityPressure: PressureRange;
  /** Ángulo fijo de la punta, en grados. */
  angle: number;
  /**
   * Si la punta gira poco a poco a lo largo del trazo (empieza girada al
   * azar). Sin él, no gira así.
   */
  angleDrift?: AngleDrift;
  /**
   * Suelta pintura también quieto, como un aerosol: mientras se mantiene
   * pulsado sin moverse, o moviéndose muy despacio, deja sellos cada poco
   * tiempo (`sprayWhileStill.ts`). Se guardan como puntos repetidos.
   */
  buildsUp?: boolean;
  /** Variación aleatoria por sello (0 = ninguna). */
  jitter: {
    /** Tamaño: ± esta proporción. */
    size: number;
    /** Ángulo: ± esta proporción de media vuelta. */
    angle: number;
    /** Desplazamiento: hasta esta proporción del tamaño. */
    scatter: number;
    /** Opacidad: hasta esta proporción menos. */
    opacity: number;
  };
}

/**
 * Motor de sellos ("dabs"): se estampa la punta a lo largo del recorrido. Los
 * sellos se acumulan hasta la opacidad plena.
 */
export interface DabPreset extends BasePreset, DabParams {
  engine: "dab";
  tip: TipShape;
  /**
   * El trazo no pinta con color: actúa sobre lo que tiene debajo. "blur" lo
   * desenfoca (la forma del trazo es la máscara); "smudge" lo arrastra y lo
   * mezcla sello a sello (ver `smudge.ts` y `smudge`).
   */
  effect?: BrushEffect;
  /** Solo con `effect: "smudge"`: cómo arrastra y mezcla lo pintado. */
  smudge?: SmudgeLook;
}

export type BrushEffect = "blur" | "smudge";

/**
 * Cómo mezcla el mezclador (`smudge.ts`). El pincel lleva cargado un trozo de
 * lo pintado; en cada sello recoge parte de lo que hay debajo y lo deja
 * mezclado con lo que llevaba. Los valores son por sello: con otro
 * espaciado cambia cuánto arrastra.
 */
export interface SmudgeLook {
  /**
   * Cuánto recoge de lo que hay debajo en cada sello, antes de dejarlo (0–1).
   * Menos, arrastra los colores más lejos.
   */
  pickup: number;
  /**
   * Cuánto se difumina lo que lleva cargado en cada sello, en proporción al
   * tamaño del pincel (0 = nada): los colores se funden en vez de
   * arrastrarse nítidos.
   */
  softness: number;
}

/** El papel de un pincel de grano, y hasta dónde llega el material en él. */
export interface PaperContact {
  /** Su relieve: el generado o el de un papel de verdad (`grainPapers.ts`). */
  name: PaperName;
  /** Tamaño de un grano (un texel de su textura), en píxeles del documento. */
  scale: number;
  /**
   * Parte del papel a la que llega el grafito (0–1) según la presión: con
   * poca, solo toca los relieves; con mucha, baja casi a todos los huecos.
   */
  depthPressure: PressureRange;
  /**
   * Ancho del paso entre el papel que toca y el que no: más, más suave. Con
   * mucha presión, deja algo en el fondo de los huecos, y se llenan al
   * repasar.
   */
  softness: number;
}

/**
 * Motor de grano (lápices, tiza, aerógrafo y acuarelas): cada sello deja
 * material según su punta (`tip`) y el relieve del papel, y lo que dejan se
 * suma. Al pasar a color, la suma se satura con una curva (1 − e^−suma):
 * repasar oscurece, pero cada vez menos, como el grafito de verdad. Ver
 * `grainRenderer.ts`.
 *
 * `flow` es lo que deja una pasada con toda la presión, antes de la curva: no
 * depende del espaciado ni del tamaño.
 */
export interface GrainPreset extends BasePreset, DabParams {
  engine: "grain";
  tip: GrainTipShape;
  /** Igual que en la tinta (`InkPreset`). */
  simulatesPressure: boolean;
  /**
   * Un toque, o un trazo más corto que la punta, deja una pasada entera. Si
   * no, deja solo su parte: con un sello, casi no se ve. Las acuarelas tienen
   * su propia marca (`landingWater`).
   */
  hasSolidTap?: boolean;
  /** La punta gira con el trazo (además de su ángulo y su variación). */
  followsStroke: boolean;
  /**
   * El papel que toca. null: ninguno, como un aerógrafo. La pintura cae en
   * proporción a la punta, sin grano.
   */
  paper: PaperContact | null;
  /** Solo en la acuarela: cómo pasa a color (ver `WatercolorLook`). */
  watercolor?: WatercolorLook;
}

/**
 * La acuarela usa el motor de grano, pero pasa a color de otra forma
 * (`watercolorShaders.ts`). Lo que dejan los sellos marca la mancha mojada,
 * que se llena enseguida: dentro, el pigmento se reparte por igual, aunque
 * los sellos se crucen. Lo oscuro que es depende de lo que apretaba el
 * pincel (`pigmentPressure`), no de cuántas veces se repasó.
 */
export interface WatercolorLook {
  /**
   * El pigmento de cada sello (0–1) según la presión. Donde se juntan sellos
   * con presiones distintas, se mezcla en proporción a lo que dejó cada uno.
   */
  pigmentPressure: PressureRange;
  /** Opacidad de la mancha con todo el pigmento: la acuarela nunca tapa del todo. */
  density: number;
  /**
   * Hasta dónde llega la mancha: lo que tienen que dejar los sellos en un
   * píxel para mojarlo (una pasada deja `flow` en el centro del trazo). La
   * mancha acaba ahí, en un paso del ancho de `edgeSoftness`: casi de golpe
   * en las dos acuarelas, que tienen el borde nítido.
   */
  edgeWater: number;
  /** Ancho del paso entre lo mojado y lo seco, en las mismas unidades. */
  edgeSoftness: number;
  /**
   * Cuánto sube y baja `edgeWater` de un sitio a otro, en proporción a él
   * (0 = igual en todas partes). Lo mueve un ruido suave fijo al documento:
   * los lados del trazo ondulan y sus extremos salen como manchas.
   */
  edgeWaviness: number;
  /** Tamaño de esas ondas, en proporción al tamaño del pincel. */
  edgeWaveSize: number;
  /**
   * Lo que moja el primer sello del trazo, donde se posa el pincel, en
   * proporción a lo que moja una pasada (`flow`). Los demás mojan su parte
   * por el espaciado: uno solo no llegaría a `edgeWater`, y un toque sin
   * arrastrar no dejaría nada. Por encima de `edgeWater` × (1 +
   * `edgeWaviness`), un toque siempre deja mancha.
   */
  landingWater: number;
  /**
   * Cuánto más pigmento se queda en los huecos del papel que en los
   * relieves (0 = igual en todo el papel).
   */
  granulation: number;
  /**
   * Ancho del borde oscuro (al secarse, el pigmento se va al borde de la
   * mancha), en proporción al radio de la punta y desde su borde. Así sale
   * igual con cualquier tamaño y al exportar a más resolución.
   */
  rimWidth: number;
  /** Cuánto más pigmento tiene el borde, en su parte más oscura (0 = nada). */
  rimStrength: number;
  /**
   * Tamaño de las manchas claras y oscuras de dentro del trazo (el pigmento
   * no se reparte igual al secarse), en proporción al tamaño del pincel.
   */
  mottleSize: number;
  /** Cuánto cambia el pigmento entre esas manchas (0 = liso). */
  mottling: number;
  /** Cuánto más pigmento se queda en las fibras del papel (0 = no se ven). */
  fiberStrength: number;
}

export type BrushPreset = InkPreset | DabPreset | GrainPreset;

const NO_JITTER = { size: 0, angle: 0, scatter: 0, opacity: 0 };
const FULL = { min: 1, max: 1 };

/**
 * La punta de la Acuarela: una gota marcada. La mancha llena hasta cerca del
 * borde, y el borde se rompe un poco. «Mezclar con agua» usa su forma.
 */
const WATERCOLOR_TIP: GrainTipShape = {
  hardness: 0.85,
  roughness: 0.15,
  irregularity: 0.6,
};

/**
 * La gota de la Acuarela gira poco a poco a lo largo del trazo (cambia de
 * rumbo cada tamaño del pincel): los lados se ensanchan y se estrechan con su
 * forma. Girando al azar en cada sello, la forma se compensaba y solo se veía
 * en los toques. Cada toque sale girado de otra forma.
 */
const WATERCOLOR_ANGLE_DRIFT: AngleDrift = { amount: 1, length: 1 };

/** Cómo pasa a color la Acuarela; la Acuarela húmeda cambia su borde. */
const WATERCOLOR_LOOK: WatercolorLook = {
  pigmentPressure: { min: 0.45, max: 1 },
  density: 0.8,
  edgeWater: 0.3,
  edgeSoftness: 0.03,
  edgeWaviness: 0.6,
  edgeWaveSize: 0.35,
  landingWater: 0.6,
  granulation: 0.3,
  rimWidth: 0.5,
  rimStrength: 2,
  mottleSize: 0.45,
  mottling: 0.25,
  fiberStrength: 0.4,
};

/**
 * Los presets son parte del documento: un trazo guarda el id de su preset y
 * se vuelve a pintar con estos parámetros. Cambiar un preset cambia cómo se
 * ven los trazos ya hechos (cuando haya autoguardado, habrá que versionarlos).
 */
export const BRUSH_PRESETS: Record<BrushPresetId, BrushPreset> = {
  pen: {
    id: "pen",
    name: "Pluma",
    kind: "draw",
    blend: "source-over",
    engine: "ink",
    tip: { shape: "round" },
    // Con la mitad de la presión, el tamaño elegido.
    sizePressure: { min: 0.4, max: 1.6 },
    simulatesPressure: true,
    taperEnd: 4,
    defaults: { size: 16, opacity: 1, stabilizer: 0.3 },
  },
  marker: {
    id: "marker",
    name: "Marcador",
    kind: "draw",
    blend: "source-over",
    engine: "ink",
    tip: { shape: "round" },
    sizePressure: FULL,
    simulatesPressure: false,
    taperEnd: 0,
    defaults: { size: 40, opacity: 1, stabilizer: 0.2 },
  },
  pencil: {
    id: "pencil",
    name: "Lápiz",
    kind: "draw",
    blend: "source-over",
    engine: "grain",
    spacing: 0.06,
    // Más claro que Grafito, y con el mismo grosor a cualquier velocidad.
    flow: 1.5,
    simulatesPressure: false,
    hasSolidTap: true,
    sizePressure: { min: 0.6, max: 1 },
    opacityPressure: { min: 0.3, max: 1 },
    angle: 0,
    jitter: { size: 0.04, angle: 0.05, scatter: 0.03, opacity: 0.08 },
    tip: { hardness: 0.8, roughness: 0.25, irregularity: 0 },
    followsStroke: true,
    paper: {
      name: "graphite",
      scale: 0.4,
      // Llega a casi todo: la línea es continua, con alguna mota.
      depthPressure: { min: 0.62, max: 0.85 },
      softness: 0.25,
    },
    defaults: { size: 6, opacity: 0.9, stabilizer: 0.15 },
  },
  chalk: {
    id: "chalk",
    name: "Tiza",
    kind: "draw",
    blend: "source-over",
    engine: "grain",
    spacing: 0.05,
    flow: 3,
    simulatesPressure: false,
    hasSolidTap: true,
    sizePressure: { min: 0.7, max: 1 },
    opacityPressure: { min: 0.6, max: 1 },
    angle: 0,
    jitter: { size: 0.04, angle: 0.05, scatter: 0.03, opacity: 0.08 },
    // Una barra áspera: aprieta de forma desigual y deja vetas a lo largo.
    tip: { hardness: 0.65, roughness: 0.6, irregularity: 0 },
    followsStroke: true,
    paper: {
      name: "graphite",
      // Motas más grandes que las de los lápices.
      scale: 0.8,
      // Seca: no baja a los huecos hondos, y al repasar se van llenando.
      depthPressure: { min: 0.65, max: 0.92 },
      softness: 0.22,
    },
    defaults: { size: 40, opacity: 1, stabilizer: 0 },
  },
  airbrush: {
    id: "airbrush",
    name: "Aerógrafo",
    kind: "draw",
    blend: "source-over",
    // En el motor de grano por cómo suma: cada sello deja muy poca pintura, y
    // en los 8 bits de un canvas se perdía en el borde.
    engine: "grain",
    spacing: 0.08,
    flow: 1,
    simulatesPressure: false,
    sizePressure: { min: 0.8, max: 1 },
    opacityPressure: { min: 0.2, max: 1 },
    angle: 0,
    buildsUp: true,
    jitter: NO_JITTER,
    tip: { hardness: 0, roughness: 0, irregularity: 0 },
    followsStroke: false,
    paper: null,
    defaults: { size: 120, opacity: 0.8, stabilizer: 0.1 },
  },
  spray: {
    id: "spray",
    name: "Spray",
    kind: "draw",
    blend: "source-over",
    engine: "dab",
    tip: { shape: "spatter" },
    spacing: 0.14,
    flow: 1,
    sizePressure: { min: 0.7, max: 1 },
    opacityPressure: { min: 0.4, max: 1 },
    angle: 0,
    buildsUp: true,
    jitter: { ...NO_JITTER, angle: 1 },
    defaults: { size: 80, opacity: 1, stabilizer: 0 },
  },
  highlighter: {
    id: "highlighter",
    name: "Resaltador",
    kind: "draw",
    blend: "multiply",
    layer: "highlight",
    engine: "ink",
    tip: { shape: "flat", ratio: 0.3, angle: -45 },
    sizePressure: FULL,
    simulatesPressure: false,
    taperEnd: 0,
    defaults: { size: 50, opacity: 0.5, stabilizer: 0.3 },
  },
  calligraphy: {
    id: "calligraphy",
    name: "Caligrafía",
    kind: "draw",
    blend: "source-over",
    engine: "ink",
    // La punta plana del resaltador, más fina y opaca.
    tip: { shape: "flat", ratio: 0.16, angle: -40 },
    sizePressure: { min: 0.6, max: 1 },
    simulatesPressure: false,
    taperEnd: 0,
    defaults: { size: 30, opacity: 1, stabilizer: 0.35 },
  },
  neon: {
    id: "neon",
    name: "Neón",
    kind: "draw",
    blend: "source-over",
    engine: "dab",
    tip: { shape: "glow", core: 0.28, landing: 0.6 },
    spacing: 0.08,
    // Es el flujo del halo: se acumula hasta el color pleno junto al núcleo.
    flow: 0.25,
    sizePressure: { min: 0.7, max: 1 },
    opacityPressure: FULL,
    angle: 0,
    jitter: NO_JITTER,
    defaults: { size: 44, opacity: 1, stabilizer: 0.25 },
  },
  shapes: {
    id: "shapes",
    name: "Formas",
    kind: "draw",
    blend: "source-over",
    engine: "dab",
    tip: { shape: "stamp" },
    // Más de 1: las figuras quedan separadas, no forman una línea.
    spacing: 1.25,
    flow: 1,
    sizePressure: { min: 0.5, max: 1 },
    opacityPressure: FULL,
    angle: 0,
    jitter: { size: 0.15, angle: 0.1, scatter: 0.05, opacity: 0 },
    defaults: { size: 40, opacity: 1, stabilizer: 0.1 },
  },
  blur: {
    id: "blur",
    name: "Desenfoque",
    kind: "draw",
    blend: "source-over",
    engine: "dab",
    effect: "blur",
    // Borde suave: la zona desenfocada se funde con la nítida.
    tip: { shape: "round", hardness: 0.35 },
    spacing: 0.1,
    flow: 1,
    sizePressure: { min: 0.6, max: 1 },
    opacityPressure: FULL,
    angle: 0,
    jitter: NO_JITTER,
    // La opacidad es la intensidad: cuánto se mezcla lo desenfocado.
    defaults: { size: 90, opacity: 1, stabilizer: 0 },
  },
  graphite: {
    id: "graphite",
    name: "Grafito",
    kind: "draw",
    blend: "source-over",
    engine: "grain",
    // Muy junto, como el lápiz «Swansea» de Procreate: las motas de la punta
    // dejan vetas en la dirección del trazo.
    spacing: 0.045,
    // Una pasada con toda la presión llega al ~90 % en el centro del trazo.
    flow: 4,
    simulatesPressure: true,
    // Con poca presión, una línea fina y clara que solo toca los relieves del
    // papel; con mucha, gruesa y casi sólida.
    sizePressure: { min: 0.25, max: 1 },
    opacityPressure: { min: 0.3, max: 1 },
    angle: 0,
    jitter: { size: 0.04, angle: 0.05, scatter: 0.03, opacity: 0.08 },
    // El borde lo rompe el grano: la punta aprieta igual hasta el 80 % del
    // radio y menos después.
    tip: { hardness: 0.8, roughness: 0.25, irregularity: 0 },
    followsStroke: true,
    paper: {
      // Un papel de dibujo de verdad (Paper001 de ambientCG).
      name: "graphite",
      // Motas del tamaño de las del lápiz del video, comparado a la misma
      // escala. Con más, la trama del papel sale en rayitas en las líneas
      // suaves.
      scale: 0.5,
      // Con poca presión llega a algo más de la mitad del papel (la línea es
      // continua, en motas); con mucha, a casi todo, y el papel aún asoma en
      // motas finas.
      depthPressure: { min: 0.58, max: 0.95 },
      softness: 0.18,
    },
    defaults: { size: 8, opacity: 1, stabilizer: 0.1 },
  },
  watercolor: {
    id: "watercolor",
    name: "Acuarela",
    kind: "draw",
    // Pintura transparente: oscurece lo que ya hay pintado debajo, también
    // otra acuarela. Va en la capa de pintura (ver `layers.ts`).
    blend: "multiply",
    engine: "grain",
    spacing: 0.05,
    // Lo que deja una pasada moja el papel (ver `edgeWater`): la presión no
    // cambia cuánto moja, sino cuánto pigmento lleva.
    flow: 1,
    simulatesPressure: true,
    sizePressure: { min: 0.7, max: 1 },
    opacityPressure: FULL,
    angle: 0,
    jitter: { size: 0.02, angle: 0, scatter: 0, opacity: 0 },
    angleDrift: WATERCOLOR_ANGLE_DRIFT,
    tip: WATERCOLOR_TIP,
    followsStroke: false,
    paper: {
      name: "watercolor",
      scale: 1.2,
      // La pintura llega a todo el papel menos en el borde de la punta, donde
      // aprieta menos y solo toca los relieves.
      depthPressure: { min: 1, max: 1.2 },
      softness: 0.2,
    },
    watercolor: WATERCOLOR_LOOK,
    defaults: { size: 40, opacity: 1, stabilizer: 0.15 },
  },
  wetWatercolor: {
    id: "wetWatercolor",
    name: "Acuarela húmeda",
    kind: "draw",
    // Transparente como la Acuarela, y en la misma capa.
    blend: "multiply",
    engine: "grain",
    spacing: 0.05,
    flow: 1,
    simulatesPressure: true,
    // Para líneas: con la presión va de fina a gruesa.
    sizePressure: { min: 0.35, max: 1 },
    opacityPressure: FULL,
    angle: 0,
    jitter: { size: 0.02, angle: 0, scatter: 0, opacity: 0 },
    // Redonda y sin motas: la línea sale continua, sin los bultos de la gota.
    tip: { hardness: 0.6, roughness: 0, irregularity: 0 },
    followsStroke: false,
    paper: {
      name: "watercolor",
      scale: 1.2,
      // Tan hondo que la pintura llega a todo el papel salvo en el último filo
      // de la punta: el grano no rompe el borde, que sale limpio, sin pelusa.
      // Dentro, el papel se sigue viendo por la granulación y las fibras.
      depthPressure: { min: 20, max: 20 },
      softness: 0.2,
    },
    // El borde de la pintura mojada al secarse: nítido, casi recto y con una
    // línea fina algo más oscura (`rimWidth` y `rimStrength`).
    watercolor: {
      ...WATERCOLOR_LOOK,
      edgeWater: 0.25,
      edgeSoftness: 0.05,
      edgeWaviness: 0.05,
      rimWidth: 0.3,
      rimStrength: 1.4,
      mottling: 0.15,
    },
    // Fina y con la estabilización de la Pluma, para líneas.
    defaults: { size: 16, opacity: 1, stabilizer: 0.3 },
  },
  wetBlender: {
    id: "wetBlender",
    name: "Mezclar con agua",
    kind: "draw",
    blend: "source-over",
    engine: "dab",
    // No pone color: arrastra y mezcla lo pintado (`smudge.ts`).
    effect: "smudge",
    // Recoge poco en cada sello (arrastra el color un trecho) y difumina lo
    // que lleva: los colores se funden en vez de arrastrarse nítidos. Elegido
    // con una hoja de prueba sobre las acuarelas, la Pluma y el Marcador.
    smudge: { pickup: 0.3, softness: 0.2 },
    // La gota de la Acuarela, con su giro: lo mezclado tiene la forma de sus
    // manchas. Con su borde duro se veía el de cada sello (estos van más
    // separados que los de la Acuarela); más blando, se funde con lo de
    // alrededor.
    tip: { shape: "blot", blot: { ...WATERCOLOR_TIP, hardness: 0.5 } },
    angleDrift: WATERCOLOR_ANGLE_DRIFT,
    // Con lo cargado difuminado no se ven los sellos, y cada uno cuesta:
    // más separados que los del Desenfoque.
    spacing: 0.25,
    flow: 1,
    sizePressure: { min: 0.6, max: 1 },
    // Con lápiz, apretar más mezcla más. La opacidad del pincel es la fuerza.
    opacityPressure: { min: 0.3, max: 1 },
    angle: 0,
    jitter: NO_JITTER,
    defaults: { size: 40, opacity: 1, stabilizer: 0.15 },
  },
  eraserHard: {
    id: "eraserHard",
    name: "Borrador duro",
    kind: "eraser",
    blend: "destination-out",
    engine: "ink",
    tip: { shape: "round" },
    sizePressure: { min: 0.5, max: 1 },
    simulatesPressure: false,
    taperEnd: 0,
    defaults: { size: 50, opacity: 1, stabilizer: 0 },
  },
  eraserSoft: {
    id: "eraserSoft",
    name: "Borrador suave",
    kind: "eraser",
    blend: "destination-out",
    engine: "dab",
    tip: { shape: "round", hardness: 0.2 },
    spacing: 0.08,
    flow: 0.25,
    sizePressure: { min: 0.8, max: 1 },
    opacityPressure: { min: 0.3, max: 1 },
    angle: 0,
    jitter: NO_JITTER,
    defaults: { size: 100, opacity: 1, stabilizer: 0 },
  },
};

export const BRUSH_PRESET_IDS = Object.keys(BRUSH_PRESETS) as BrushPresetId[];

export const getBrushPreset = (id: BrushPresetId): BrushPreset =>
  BRUSH_PRESETS[id];

/** Efecto que aplica el preset en lugar de pintar (null = pinta con color). */
export const brushEffect = (id: BrushPresetId): BrushEffect | null => {
  const preset = BRUSH_PRESETS[id];
  return (preset.engine === "dab" && preset.effect) || null;
};

/**
 * El botón «Rellenar» sirve con el pincel: con el mezclador no, porque no
 * pone color y mezclar todo el lienzo de golpe no tiene sentido.
 */
export const canFillCanvas = (id: BrushPresetId) =>
  brushEffect(id) !== "smudge";

/** El preset estampa la figura elegida por el usuario (pincel de formas). */
export const usesStampShape = (id: BrushPresetId) => {
  const preset = BRUSH_PRESETS[id];
  return preset.engine === "dab" && preset.tip.shape === "stamp";
};
