import { GRAIN_TILE_SIDE } from "./grainDabs";

/** `layout(location)` de los dos atributos de cada sello (ver `DAB_FLOATS`). */
export const PLACEMENT_LOCATION = 0;
export const INK_LOCATION = 1;

/** Un número al azar (0–1) para cada valor de `p`: siempre el mismo. */
const HASH = `
float hash(vec3 p) {
  return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
}`;

/**
 * El centro del píxel que se pinta, en el destino. Hace falta `regionOrigin`:
 * la región va en la esquina de arriba del framebuffer, y la fila 0 de
 * gl_FragCoord es la de abajo.
 */
const DEVICE_PIXEL = `vec2(
    regionOrigin.x + gl_FragCoord.x,
    regionOrigin.y + ${GRAIN_TILE_SIDE}.0 - gl_FragCoord.y
  )`;

/**
 * Un cuadrado por sello (dibujo instanciado, 4 vértices en tira), girado y
 * escalado. La región que se pinta (`regionOrigin` y `regionSize`, en
 * píxeles del destino) ocupa el viewport entero.
 */
export const DAB_VERTEX_SHADER = `#version 300 es
layout(location = ${PLACEMENT_LOCATION}) in vec4 placement; // x, y, radio, giro
layout(location = ${INK_LOCATION}) in vec3 ink; // tinta, profundidad, pigmento
uniform vec2 regionOrigin;
uniform vec2 regionSize;
out vec2 tipCoord;
out float amount;
out float depth;
out float pigment;
flat out float dabIndex;

void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  float c = cos(placement.w);
  float s = sin(placement.w);
  vec2 offset = mat2(c, s, -s, c) * (corner * placement.z);
  vec2 position = (placement.xy + offset - regionOrigin) / regionSize;
  tipCoord = corner * 0.5 + 0.5;
  amount = ink.x;
  depth = ink.y;
  pigment = ink.z;
  dabIndex = float(gl_InstanceID);
  // La fila de arriba de la región, arriba del viewport.
  gl_Position = vec4(position.x * 2.0 - 1.0, 1.0 - position.y * 2.0, 0.0, 1.0);
}`;

/**
 * Lo que deja cada sello en un píxel: la tinta del sello, si la punta toca
 * ese píxel y lo que llega al papel. Se suma (mezcla ONE, ONE) en la textura
 * de acumulación: en el rojo, la tinta; en el verde, la tinta por el
 * pigmento del sello (solo lo usa la acuarela, ver `watercolorShaders.ts`).
 *
 * En el alfa se queda el mayor (mezcla MAX) de lo adentro que cae el píxel
 * en cada sello: 0 en el borde de la forma de la punta y 1 en su centro (el
 * verde de su textura, ver `createGrainTip`). Es la distancia al borde del
 * trazo, en proporción al radio: la acuarela lo usa para su borde oscuro.
 * Con el máximo, y no la suma, no crece al repasar.
 *
 * El papel va fijo al documento: su coordenada sale del píxel del destino.
 * La presión (por lo que aprieta la punta en ese punto) decide la
 * profundidad: hasta qué altura del papel (ecualizado, así que es la parte
 * del papel) llega el grafito, con un paso suave. Más abajo no deja nada.
 *
 * Sin papel (`usesPaper`; el Aerógrafo), deja la pintura del sello en
 * proporción a lo que marca la punta.
 */
export const DAB_FRAGMENT_SHADER = `#version 300 es
precision highp float;
uniform sampler2D tip;
uniform sampler2D paper;
uniform bool usesPaper;
uniform vec2 regionOrigin;
uniform vec2 paperOffset;
uniform vec2 paperScale;
uniform float paperLod;
uniform float softness;
uniform float sumScale;
uniform float quantum;
in vec2 tipCoord;
in float amount;
in float depth;
in float pigment;
flat in float dabIndex;
out vec4 deposit;
${HASH}

void main() {
  vec2 device = ${DEVICE_PIXEL};
  // Con el detalle de la escala del documento (paperLod), no del destino: un
  // papel más nítido tiene más huecos, y al exportar a más resolución el
  // trazo saldría más claro que en el lienzo.
  float height = textureLod(paper, (device - paperOffset) * paperScale, paperLod).r;
  vec2 tipSample = texture(tip, tipCoord).rg;
  // Donde la punta aprieta menos (el borde, entre sus motas) el grafito baja
  // menos en el papel: el borde sale roto por el grano, no difuminado.
  float contact = tipSample.r;
  float threshold = 1.0 - depth * contact;
  // El paso es suave: con mucha presión, al fondo de los huecos llega algo y
  // repasando se van llenando; con poca, no les llega nada.
  float reach = smoothstep(threshold - softness, threshold + softness, height);
  // Lo que deja no baja con lo que aprieta la punta (eso ya lo hace el
  // grano): solo se apaga en el último tramo, para que no salga escalonado.
  // Fuera del círculo de la punta, su textura vale 0.
  float onPaper = smoothstep(0.0, 0.2, contact) * reach;
  float value = amount * (usesPaper ? onPaper : contact);
  // Con la acumulación de 8 bits, un ruido de medio nivel reparte el redondeo
  // (sin él, lo que deja cada sello se perdería). Con la de 16, quantum = 0.
  vec2 dither = (vec2(
    hash(vec3(device, dabIndex)),
    hash(vec3(device, dabIndex + 0.5))
  ) - 0.5) * quantum;
  deposit = vec4(vec2(value, value * pigment) * sumScale + dither, 0.0, tipSample.g);
}`;

/** Un triángulo que cubre el viewport: (-1, -1), (3, -1) y (-1, 3). */
export const COLOR_VERTEX_SHADER = `#version 300 es
void main() {
  vec2 position = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0;
  gl_Position = vec4(position, 0.0, 1.0);
}`;

/**
 * La tinta sumada pasa a color (premultiplicado, como el canvas): la
 * densidad se satura con 1 − e^−suma. Cada pasada oscurece menos que la
 * anterior, sin un tope brusco. La acumulación ocupa el mismo sitio del
 * framebuffer que el viewport.
 *
 * `dither` es el ruido contra los escalones: el lienzo guarda 256 niveles, y
 * un degradado muy suave sin grano que lo disimule (el del Aerógrafo) se vería
 * en aros, sobre todo con varios trazos tenues uno encima de otro. Medio
 * nivel de ruido, distinto en cada trazo (`ditherSeed`), los deshace. Nunca es
 * mayor que la densidad: donde no hay pintura, no hay ruido.
 */
export const COLOR_FRAGMENT_SHADER = `#version 300 es
precision highp float;
uniform sampler2D accumulation;
uniform vec3 color;
uniform float sumScale;
uniform vec2 regionOrigin;
uniform float dither;
uniform float ditherSeed;
out vec4 pixel;
${HASH}

void main() {
  float sum = texelFetch(accumulation, ivec2(gl_FragCoord.xy), 0).r / sumScale;
  float density = 1.0 - exp(-sum);
  // El ruido se repite cada 256 px: con coordenadas de miles de píxeles, el
  // seno pierde precisión en algunos móviles.
  vec2 cell = mod(${DEVICE_PIXEL}, 256.0);
  float noise = hash(vec3(cell, ditherSeed)) - 0.5;
  density += noise * min(dither, 2.0 * density);
  pixel = vec4(color * density, density);
}`;
