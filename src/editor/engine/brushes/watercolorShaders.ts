import { GRAIN_TILE_SIDE } from "./grainDabs";

/**
 * La acuarela pasa a color (premultiplicado, como el canvas). Lee la suma de
 * sus sellos (`DAB_FRAGMENT_SHADER`): en el rojo, lo que mojan; en el verde,
 * lo mismo por el pigmento de cada sello.
 *
 * - **La mancha** se llena enseguida (`wetness`): dentro es casi uniforme,
 *   aunque los sellos se crucen, y su borde es el de la punta, roto por el
 *   papel donde aprieta menos.
 * - **El pigmento** es la media del de los sellos que mojaron el píxel,
 *   pesada por lo que dejó cada uno: lo oscuro depende de la presión, no de
 *   cuántas veces se repasó.
 * - **El papel** (fijo al documento, como en los sellos): el pigmento se
 *   queda más en sus huecos que en sus relieves (`granulation`).
 *
 * La acumulación ocupa el mismo sitio del framebuffer que el viewport.
 */
export const WATERCOLOR_FRAGMENT_SHADER = `#version 300 es
precision highp float;
uniform sampler2D accumulation;
uniform sampler2D paper;
uniform vec2 regionOrigin;
uniform vec2 paperOffset;
uniform vec2 paperScale;
uniform float paperLod;
uniform vec3 color;
uniform float sumScale;
uniform float density;
uniform float edgeWater;
uniform float edgeSoftness;
uniform float granulation;
out vec4 pixel;

void main() {
  vec2 sums = texelFetch(accumulation, ivec2(gl_FragCoord.xy), 0).rg / sumScale;
  float water = sums.r;
  float wash = smoothstep(edgeWater - edgeSoftness, edgeWater + edgeSoftness, water);
  float pigment = water > 1e-4 ? clamp(sums.g / water, 0.0, 1.0) : 0.0;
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
  float alpha = clamp(density * wash * pigment * grain, 0.0, 1.0);
  pixel = vec4(color * alpha, alpha);
}`;
