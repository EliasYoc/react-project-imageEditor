import type { MeshGradient, Size } from "../../model/types";
import { MAX_BLOBS, profileExponent } from "./mesh";

/*
 * El degradado de manchas animado se pinta con WebGL: en cada fotograma la
 * GPU calcula cada píxel con la misma caída que el pintor 2D
 * (`blobWeight`: intensidad · 2^−(d^p)) y mezcla las manchas igual que él
 * (como «source-over»), así que se ve igual que el degradado quieto.
 *
 * El shader se compila una vez; las manchas llegan en uniforms, así que
 * mover un slider no lo recompila. Los colores van con el alfa
 * premultiplicado, como los guarda el canvas: el color base puede ser
 * transparente.
 */

const VERTEX_SHADER = `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }`;

const FRAGMENT_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
const int MAX_BLOBS = ${MAX_BLOBS};
uniform float height;
uniform vec4 base;
uniform int blobCount;
uniform vec2 centers[MAX_BLOBS];
uniform vec3 colors[MAX_BLOBS];
uniform float sizes[MAX_BLOBS];
uniform float intensities[MAX_BLOBS];
uniform float exponent;
void main() {
  // gl_FragCoord empieza abajo; los centros, arriba (como en el canvas 2D).
  vec2 point = vec2(gl_FragCoord.x, height - gl_FragCoord.y);
  vec4 color = base;
  for (int index = 0; index < MAX_BLOBS; index++) {
    if (index >= blobCount) break;
    float distance = length(point - centers[index]) / sizes[index];
    float weight = intensities[index] * exp2(-pow(distance, exponent));
    color = vec4(colors[index] * weight, weight) + color * (1.0 - weight);
  }
  gl_FragColor = color;
}`;

interface MeshRenderer {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  uniforms: Record<
    | "height"
    | "base"
    | "blobCount"
    | "centers"
    | "colors"
    | "sizes"
    | "intensities"
    | "exponent",
    WebGLUniformLocation | null
  >;
}

const compileShader = (
  gl: WebGLRenderingContext,
  type: GLenum,
  source: string
) => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
};

const linkProgram = (gl: WebGLRenderingContext) => {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
};

/** Un solo triángulo que cubre todo el canvas (más barato que dos). */
const bindFullScreenTriangle = (
  gl: WebGLRenderingContext,
  program: WebGLProgram
) => {
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW
  );
  const position = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
};

/**
 * Crea el canvas, el contexto y el programa; null si el navegador no puede o
 * si no tiene GPU.
 */
const createMeshRenderer = (): MeshRenderer | null => {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    // Sin GPU, el navegador emula WebGL en la CPU (SwiftShader) y el pintor
    // 2D es casi el doble de rápido (medido en Edge a 1080 × 1080: 6,4 ms
    // por fotograma contra 11,8): así no se crea el contexto y se pinta en 2D.
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;
  const program = linkProgram(gl);
  if (!program) return null;
  gl.useProgram(program);
  bindFullScreenTriangle(gl, program);
  const location = (name: string) => gl.getUniformLocation(program, name);
  return {
    canvas,
    gl,
    uniforms: {
      height: location("height"),
      base: location("base"),
      blobCount: location("blobCount"),
      centers: location("centers"),
      colors: location("colors"),
      sizes: location("sizes"),
      intensities: location("intensities"),
      exponent: location("exponent"),
    },
  };
};

/**
 * El pintor, que se crea la primera vez y lo comparten el lienzo y la
 * exportación. null: no hay WebGL o no hay GPU (se pinta en 2D).
 */
let renderer: MeshRenderer | null | undefined;

const getRenderer = () => {
  // Si la GPU pierde el contexto (pasa en móviles), se crea otro.
  if (renderer?.gl.isContextLost()) renderer = undefined;
  if (renderer === undefined) renderer = createMeshRenderer();
  return renderer;
};

const resizeCanvas = (
  { canvas, gl }: MeshRenderer,
  { width, height }: Size
) => {
  if (canvas.width === width && canvas.height === height) return;
  canvas.width = width;
  canvas.height = height;
  gl.viewport(0, 0, width, height);
};

/** Pasa el degradado a los uniforms, en píxeles del canvas. */
const uploadMesh = (
  { gl, uniforms }: MeshRenderer,
  mesh: MeshGradient,
  { width, height }: Size
) => {
  const longSide = Math.max(width, height);
  const centers = new Float32Array(MAX_BLOBS * 2);
  const colors = new Float32Array(MAX_BLOBS * 3);
  const sizes = new Float32Array(MAX_BLOBS).fill(1);
  const intensities = new Float32Array(MAX_BLOBS);
  mesh.blobs.forEach(({ center, color, size, intensity }, index) => {
    centers.set([center.x * width, center.y * height], index * 2);
    colors.set([color.r / 255, color.g / 255, color.b / 255], index * 3);
    // Una mancha sin tamaño no se ve (el pintor 2D tampoco la pinta).
    sizes[index] = size > 0 ? size * longSide : 1;
    intensities[index] = size > 0 ? intensity : 0;
  });
  const { r, g, b, a } = mesh.base;
  gl.uniform1f(uniforms.height, height);
  gl.uniform4f(uniforms.base, (r / 255) * a, (g / 255) * a, (b / 255) * a, a);
  gl.uniform1i(uniforms.blobCount, mesh.blobs.length);
  gl.uniform2fv(uniforms.centers, centers);
  gl.uniform3fv(uniforms.colors, colors);
  gl.uniform1fv(uniforms.sizes, sizes);
  gl.uniform1fv(uniforms.intensities, intensities);
  gl.uniform1f(uniforms.exponent, profileExponent(mesh.blur));
};

/**
 * Pinta las manchas (sin grano) en un canvas de WebGL que mide `size` y lo
 * devuelve. Hay que copiarlo enseguida, en la misma tarea: el siguiente
 * fotograma lo vuelve a pintar, y el navegador lo vacía al mostrarlo. null
 * si no hay WebGL o no hay GPU: entonces se pinta en 2D.
 */
export const paintMeshWithWebGl = (
  mesh: MeshGradient,
  size: Size
): HTMLCanvasElement | null => {
  const current = getRenderer();
  if (!current) return null;
  resizeCanvas(current, size);
  uploadMesh(current, mesh, size);
  current.gl.drawArrays(current.gl.TRIANGLES, 0, 3);
  return current.canvas;
};
