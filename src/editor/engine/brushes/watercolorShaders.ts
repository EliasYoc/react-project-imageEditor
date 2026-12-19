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
 *
 * La acumulación ocupa el mismo sitio del framebuffer que el viewport.
 */
export const WATERCOLOR_FRAGMENT_SHADER = `#version 300 es
precision highp float;
uniform sampler2D accumulation;
uniform sampler2D paper;
uniform float sumScale;
uniform vec2 regionOrigin;
uniform vec2 paperOffset;
uniform vec2 paperScale;
uniform float paperLod;
uniform vec3 color;
uniform float density;
uniform float edgeWater;
uniform float edgeSoftness;
uniform float granulation;
uniform float rimWidth;
uniform float rimStrength;
out vec4 pixel;

void main() {
  vec4 sums = texelFetch(accumulation, ivec2(gl_FragCoord.xy), 0);
  float water = sums.r / sumScale;
  float wet = smoothstep(edgeWater - edgeSoftness, edgeWater + edgeSoftness, water);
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
  float nearWetEdge = 1.0 - smoothstep(edgeWater, 1.0, water);
  float rim = nearTipEdge * nearWetEdge;
  // El centro del píxel en el destino (la fila 0 de gl_FragCoord es la de abajo).
  vec2 device = vec2(
    regionOrigin.x + gl_FragCoord.x,
    regionOrigin.y + ${GRAIN_TILE_SIDE}.0 - gl_FragCoord.y
  );
  float height = textureLod(paper, (device - paperOffset) * paperScale, paperLod).r;
  // El pigmento se posa en los huecos más hondos (la cuarta parte más baja del
  // papel): motas más oscuras sobre una aguada lisa. Las alturas están
  // ecualizadas, así que «pits» vale 1/8 de media y la mancha no cambia de tono.
  float pits = 1.0 - smoothstep(0.0, 0.25, height);
  float grain = 1.0 + granulation * (pits - 0.125);
  // El borde y los huecos tienen una capa de pigmento más gruesa: lo que tapa
  // una capa (density × pigment) se eleva a ese grosor, como en un vidrio de
  // color más grueso. Oscurece sin llegar de golpe a tapar del todo.
  float layer = density * pigment;
  float thickness = (1.0 + rimStrength * rim) * grain;
  float alpha = wet * (1.0 - pow(1.0 - layer, thickness));
  pixel = vec4(color * alpha, alpha);
}`;
