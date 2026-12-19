import { GRAIN_TILE_SIDE } from "./grainDabs";

/** `layout(location)` de los dos atributos de cada sello (ver `DAB_FLOATS`). */
export const PLACEMENT_LOCATION = 0;
export const INK_LOCATION = 1;

/**
 * Un cuadrado por sello (dibujo instanciado, 4 vértices en tira), girado y
 * escalado. La región que se pinta (`regionOrigin` y `regionSize`, en
 * píxeles del destino) ocupa el viewport entero.
 */
export const DAB_VERTEX_SHADER = `#version 300 es
layout(location = ${PLACEMENT_LOCATION}) in vec4 placement; // x, y, radio, giro
layout(location = ${INK_LOCATION}) in vec2 ink; // tinta, profundidad
uniform vec2 regionOrigin;
uniform vec2 regionSize;
out vec2 tipCoord;
out float amount;
out float depth;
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
  dabIndex = float(gl_InstanceID);
  // La fila de arriba de la región, arriba del viewport.
  gl_Position = vec4(position.x * 2.0 - 1.0, 1.0 - position.y * 2.0, 0.0, 1.0);
}`;

/**
 * Lo que deja cada sello en un píxel: la tinta del sello × la punta × lo que
 * toca del papel. Se suma (mezcla ONE, ONE) en la textura de acumulación.
 *
 * El papel va fijo al documento: su coordenada sale del píxel del destino.
 * La presión (por lo que toca la punta en ese punto) decide la profundidad:
 * hasta qué altura del papel (ecualizado, así que es la parte del papel)
 * llega el grafito, con un paso suave. Más abajo deja solo `valleyInk`.
 */
export const DAB_FRAGMENT_SHADER = `#version 300 es
precision highp float;
uniform sampler2D tip;
uniform sampler2D paper;
uniform vec2 regionOrigin;
uniform vec2 paperOffset;
uniform vec2 paperScale;
uniform float softness;
uniform float valleyInk;
uniform float sumScale;
uniform float quantum;
in vec2 tipCoord;
in float amount;
in float depth;
flat in float dabIndex;
out vec4 deposit;

float hash(vec3 p) {
  return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
}

void main() {
  vec2 corner = tipCoord * 2.0 - 1.0;
  // Fuera del círculo no deja nada: con mipmaps, la punta se emborrona más allá.
  float inside = step(dot(corner, corner), 1.0);
  // El centro del píxel en el destino (la fila 0 de gl_FragCoord es la de abajo).
  vec2 device = vec2(
    regionOrigin.x + gl_FragCoord.x,
    regionOrigin.y + ${GRAIN_TILE_SIDE}.0 - gl_FragCoord.y
  );
  float height = texture(paper, (device - paperOffset) * paperScale).r;
  // Donde la punta toca menos (el borde, entre sus motas) el grafito baja
  // menos: el borde sale con grano, no difuminado. Dentro, toda la presión.
  float contact = texture(tip, tipCoord).r;
  float threshold = 1.0 - depth * smoothstep(0.0, 0.7, contact);
  float reach = smoothstep(threshold - softness, threshold + softness, height);
  // A los huecos también llega algo: repasando, se van llenando.
  float touch = mix(valleyInk, 1.0, reach);
  float value = amount * contact * touch * inside;
  // Con la acumulación de 8 bits, un ruido de medio nivel reparte el redondeo
  // (sin él, lo que deja cada sello se perdería). Con la de 16, quantum = 0.
  float dither = (hash(vec3(device, dabIndex)) - 0.5) * quantum;
  deposit = vec4(value * sumScale + dither, 0.0, 0.0, 0.0);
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
 */
export const COLOR_FRAGMENT_SHADER = `#version 300 es
precision highp float;
uniform sampler2D accumulation;
uniform vec3 color;
uniform float sumScale;
out vec4 pixel;

void main() {
  float sum = texelFetch(accumulation, ivec2(gl_FragCoord.xy), 0).r / sumScale;
  float density = 1.0 - exp(-sum);
  pixel = vec4(color * density, density);
}`;
