import { GRAIN_TILE_SIDE } from "./grainDabs";

/**
 * La acuarela pasa a color (premultiplicado, como el canvas). Lee la suma de
 * sus sellos (`DAB_FRAGMENT_SHADER`): en el rojo, lo que mojan; en el verde,
 * lo mismo por el pigmento de cada sello; en el alfa, lo adentro del trazo
 * que cae el píxel (0 en el borde de la punta, 1 en su centro).
 *
 * - **La mancha** acaba de golpe donde la suma llega a `edgeWater`, con la
 *   forma de la punta y rota por el papel donde la punta aprieta menos.
 *   Dentro es lisa, aunque los sellos se crucen o se repase.
 * - **Su borde ondula:** `edgeWater` sube y baja (`edgeWaviness`) con un
 *   ruido suave, fijo al documento y del tamaño del pincel
 *   (`edgeWaveScale`), así que los lados del trazo no son rectos y sus
 *   extremos salen como manchas. Los sellos solos no lo consiguen: van tan
 *   juntos que, aunque la punta sea irregular, se compensan. Cada trazo lee
 *   el ruido desde otro sitio (`edgeWaveShift`, de su semilla).
 * - **El pigmento** es la media del de los sellos que mojaron el píxel,
 *   pesada por lo que dejó cada uno: lo oscuro depende de la presión, no de
 *   cuántas veces se pasó.
 * - **El borde oscuro:** al secarse, el pigmento se va al borde de la
 *   mancha. Se oscurece lo que cae a menos de `rimWidth` (del radio) del
 *   borde de la punta, más cuanto más cerca. Al repasar dentro del mismo
 *   trazo no sale otro borde: cuenta el sello en que el píxel cae más
 *   adentro.
 * - **El papel** (fijo al documento, como en los sellos): el pigmento se
 *   posa en sus huecos más hondos (`granulation`).
 * - **Las manchas:** al secarse, el pigmento no se reparte igual. Un ruido
 *   suave, fijo al documento y del tamaño del pincel (`mottleSize`), lo
 *   reparte en manchas más claras y más oscuras (`mottling`). Cada trazo
 *   lo lee desde otro sitio (`mottleShift`, de su semilla): dos trazos no
 *   tienen las mismas manchas.
 * - **Las fibras** del papel (`watercolorFibers.ts`, fijas al documento
 *   como el papel): el pigmento se queda un poco más en ellas
 *   (`fiberStrength`).
 *
 * La acumulación ocupa el mismo sitio del framebuffer que el viewport.
 */
export const WATERCOLOR_FRAGMENT_SHADER = `#version 300 es
precision highp float;
uniform sampler2D accumulation;
uniform sampler2D paper;
uniform sampler2D fibers;
uniform float sumScale;
uniform vec2 regionOrigin;
uniform vec2 paperOffset;
uniform vec2 paperScale;
uniform float paperLod;
uniform vec3 color;
uniform float density;
uniform float edgeWater;
uniform float edgeSoftness;
uniform float edgeWaviness;
// Ruido del borde = (píxel del destino − paperOffset) × edgeWaveScale + edgeWaveShift.
uniform vec2 edgeWaveScale;
uniform vec2 edgeWaveShift;
uniform float granulation;
uniform float rimWidth;
uniform float rimStrength;
// Ruido = (píxel del destino − paperOffset) × mottleScale + mottleShift.
uniform vec2 mottleScale;
uniform vec2 mottleShift;
uniform float mottling;
uniform float fiberStrength;
out vec4 pixel;

// Un número de 0 a 1 por cada casilla de la rejilla del ruido. Con enteros,
// no con senos: lejos del origen no pierde precisión.
float hash(ivec2 cell) {
  uvec2 x = uvec2(cell);
  uvec2 q = 1103515245u * ((x >> 1u) ^ x.yx);
  uint n = 1103515245u * (q.x ^ (q.y >> 3u));
  return float(n) / 4294967295.0;
}

// Ruido de valor (0–1): el de cada casilla, mezclado suave entre casillas.
float valueNoise(vec2 point) {
  ivec2 cell = ivec2(floor(point));
  vec2 f = fract(point);
  vec2 blend = f * f * (3.0 - 2.0 * f);
  float bottom = mix(hash(cell), hash(cell + ivec2(1, 0)), blend.x);
  float top = mix(hash(cell + ivec2(0, 1)), hash(cell + ivec2(1, 1)), blend.x);
  return mix(bottom, top, blend.y);
}

// Manchas grandes con otras más pequeñas dentro (tres octavas), de 0 a 1.
float mottle(vec2 point) {
  float sum = 0.0;
  float amplitude = 0.5;
  for (int octave = 0; octave < 3; octave++) {
    sum += amplitude * valueNoise(point);
    point = point * 2.03 + 17.0;
    amplitude *= 0.5;
  }
  return sum / 0.875;
}

void main() {
  vec4 sums = texelFetch(accumulation, ivec2(gl_FragCoord.xy), 0);
  float water = sums.r / sumScale;
  // Por debajo de lo más bajo que llega el límite de la mancha, seco (sin
  // calcular el ruido del borde).
  if (water <= edgeWater * (1.0 - edgeWaviness) - edgeSoftness) {
    pixel = vec4(0.0);
    return;
  }
  // El centro del píxel en el destino (la fila 0 de gl_FragCoord es la de abajo).
  vec2 device = vec2(
    regionOrigin.x + gl_FragCoord.x,
    regionOrigin.y + ${GRAIN_TILE_SIDE}.0 - gl_FragCoord.y
  );
  // Las octavas suman casi siempre cerca de la mitad: el paso lo estira para
  // que el límite llegue a subir y bajar del todo.
  float wave = smoothstep(0.25, 0.75, mottle((device - paperOffset) * edgeWaveScale + edgeWaveShift));
  float wetEdge = edgeWater * (1.0 + edgeWaviness * (2.0 * wave - 1.0));
  float wet = smoothstep(wetEdge - edgeSoftness, wetEdge + edgeSoftness, water);
  if (wet <= 0.0) {
    pixel = vec4(0.0);
    return;
  }
  // La media del pigmento (sumScale se va: está en los dos).
  float pigment = clamp(sums.g / sums.r, 0.0, 1.0);
  // Cerca del borde: por la punta que cae más cerca (sin esto, el final del
  // trazo saldría oscuro: ahí moja menos) y por lo que mojó (sin esto, al
  // rellenar yendo y viniendo, saldría una raya entre pasada y pasada).
  float nearTipEdge = 1.0 - smoothstep(0.0, rimWidth, sums.a);
  float nearWetEdge = 1.0 - smoothstep(wetEdge, 1.0, water);
  float rim = nearTipEdge * nearWetEdge;
  vec2 paperPoint = (device - paperOffset) * paperScale;
  float height = textureLod(paper, paperPoint, paperLod).r;
  float fiber = 1.0 + fiberStrength * textureLod(fibers, paperPoint, paperLod).r;
  // El pigmento se posa en los huecos más hondos (la cuarta parte más baja del
  // papel): motas más oscuras sobre una aguada lisa. Las alturas están
  // ecualizadas, así que «pits» vale 1/8 de media y la mancha no cambia de tono.
  float pits = 1.0 - smoothstep(0.0, 0.25, height);
  float grain = 1.0 + granulation * (pits - 0.125);
  vec2 noisePoint = (device - paperOffset) * mottleScale + mottleShift;
  float blotches = 1.0 + mottling * (2.0 * smoothstep(0.3, 0.7, mottle(noisePoint)) - 1.0);
  // El borde y los huecos tienen una capa de pigmento más gruesa: lo que tapa
  // una capa (density × pigment) se eleva a ese grosor, como en un vidrio de
  // color más grueso. Oscurece sin llegar de golpe a tapar del todo.
  float layer = density * pigment;
  float thickness = (1.0 + rimStrength * rim) * grain * blotches * fiber;
  float alpha = wet * (1.0 - pow(1.0 - layer, thickness));
  pixel = vec4(color * alpha, alpha);
}`;
