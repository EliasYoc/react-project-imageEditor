import type { WeatherDesign } from "../../model/types";
import {
  bindFullScreenTriangle,
  createProgram,
} from "../../engine/webgl/program";
import {
  WEATHER_FRAGMENT_SHADER,
  WEATHER_SHADER_DESIGNS,
  WEATHER_VERTEX_SHADER,
} from "./weatherShader";

/**
 * El shader recibe el segundo dentro de una hora: con segundos muy grandes
 * (la página abierta mucho tiempo), los números de la lluvia y la nieve
 * pierden precisión y tiemblan. Una vez por hora, la escena da un salto.
 */
const SHADER_TIME_PERIOD = 3600;

interface WeatherRenderer {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  uniforms: Record<"side" | "time" | "design", WebGLUniformLocation | null>;
}

/**
 * Crea el canvas, el contexto y el programa; null si el navegador no puede o
 * si no tiene GPU.
 */
const createWeatherRenderer = (): WeatherRenderer | null => {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", {
    // El sticker es opaco: su esquina redondeada la recorta drawWeather.
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    // Sin GPU (WebGL emulado en la CPU) sale el diseño sencillo: una escena
    // en cada frame iría muy lenta.
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;
  const program = createProgram(
    gl,
    WEATHER_VERTEX_SHADER,
    WEATHER_FRAGMENT_SHADER
  );
  if (!program) return null;
  gl.useProgram(program);
  bindFullScreenTriangle(gl, gl.getAttribLocation(program, "position"));
  const location = (name: string) => gl.getUniformLocation(program, name);
  return {
    canvas,
    gl,
    uniforms: {
      side: location("side"),
      time: location("time"),
      design: location("design"),
    },
  };
};

/**
 * El pintor, que se crea la primera vez y lo comparten el lienzo, la vista
 * previa del panel y la exportación: un solo contexto WebGL para todo el
 * clima. null: no hay WebGL o no hay GPU (sale el diseño sencillo).
 */
let renderer: WeatherRenderer | null | undefined;

const getRenderer = () => {
  // Si la GPU pierde el contexto (pasa en móviles), se crea otro.
  if (renderer?.gl.isContextLost()) renderer = undefined;
  if (renderer === undefined) renderer = createWeatherRenderer();
  return renderer;
};

/** Si las escenas se pueden pintar con WebGL (si no, sale el diseño sencillo). */
export const canPaintWeatherScenes = () => getRenderer() !== null;

/**
 * Pinta la escena de `design` en el segundo `seconds`, en un cuadrado de
 * `side` píxeles, y devuelve el canvas de WebGL. Hay que copiarlo enseguida,
 * en la misma tarea: el siguiente dibujo lo vuelve a pintar, y el navegador
 * lo vacía al mostrarlo. null sin WebGL o sin GPU.
 */
export const paintWeatherScene = (
  design: WeatherDesign,
  seconds: number,
  side: number
): HTMLCanvasElement | null => {
  const current = getRenderer();
  if (!current) return null;
  const { canvas, gl, uniforms } = current;
  if (canvas.width !== side) {
    canvas.width = side;
    canvas.height = side;
    gl.viewport(0, 0, side, side);
  }
  gl.uniform1f(uniforms.side, side);
  gl.uniform1f(uniforms.time, seconds % SHADER_TIME_PERIOD);
  gl.uniform1i(uniforms.design, WEATHER_SHADER_DESIGNS[design]);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return canvas;
};
