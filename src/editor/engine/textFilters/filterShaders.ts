import type { TextFilterId } from "../../model/types";

/*
 * Los shaders de los filtros de texto (GLSL de WebGL 1). Los comentarios van
 * fuera del GLSL: dentro llegarían al navegador.
 *
 * Todo se mide en tamaños de letra (em) desde la esquina de arriba a la
 * izquierda de lo que se pinta, con la y hacia abajo: el filtro se ve igual a
 * cualquier tamaño y al exportar. Los colores llevan el alfa multiplicado.
 */

export const TEXT_FILTER_VERTEX_SHADER = `
attribute vec2 position;
uniform float flipY;
varying vec2 uv;
void main() {
  uv = vec2(position.x, position.y * flipY) * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}`;

/** Desenfoque en una dirección (`reach`, de 0 a 1 en la textura). Se pasa dos veces. */
export const BLUR_FRAGMENT_SHADER = `
precision highp float;
varying vec2 uv;
uniform sampler2D source;
uniform vec2 reach;
void main() {
  vec4 sum = vec4(0.0);
  float total = 0.0;
  for (int i = -8; i <= 8; i++) {
    float k = float(i) / 8.0;
    float weight = exp(-k * k * 3.0);
    sum += texture2D(source, uv + reach * k) * weight;
    total += weight;
  }
  gl_FragColor = sum / total;
}`;

/**
 * Lo común a todos:
 *
 * - `extra`: lo que tiene de más el dibujo, por cada lado, mientras las letras
 *   llegan de fuera del texto. `size` no lo cuenta y `p` empieza después: así
 *   lo que pinta el filtro no se mueve de su sitio al terminar.
 * - `letters`, `edge` y `halo`: las letras, y lo mismo un poco y muy
 *   desenfocado (de `edge` sale el borde; de `halo`, la luz de alrededor). Con
 *   letras transparentes, se leen como si no lo fueran (`maxAlpha`) y la
 *   transparencia se pone al final.
 * - `hash` y `noise`: azar y ruido suave. El ruido se repite cada 60 unidades
 *   de alto: así lo que sube (las llamas) vuelve a empezar sin salto.
 * - `originOf`: de qué es un color, para que el contorno y los emojis conserven
 *   el suyo: `x`, cuánto tiene del contorno; `y`, cuánto de un emoji (ni la
 *   letra ni el contorno). `limit` es la distancia a la que ya es otro color.
 *   Con degradado no se sabe qué es un emoji (0).
 * - `tint`: el color de la letra o, si es el automático (blanco o negro), el
 *   propio del filtro. `glow` es lo mismo para su luz, donde se mezclan las
 *   letras con su contorno.
 * - `inLine`: la altura dentro de su línea, de 0 (arriba) a 1.
 * - `starLight`: estrellas de cuatro puntas que nacen y mueren sobre las
 *   letras, una por celda. `period` tiene que dividir a 15.
 */
const COMMON = `
precision highp float;
varying vec2 uv;
uniform sampler2D lettersMap;
uniform sampler2D edgeMap;
uniform sampler2D haloMap;
uniform sampler2D shadowMap;
uniform vec2 size;
uniform float extra;
uniform vec2 lines;
uniform vec3 textColor;
uniform vec3 strokeColor;
uniform float hasStroke;
uniform float isAutoColor;
uniform float isGradient;
uniform float maxAlpha;
uniform float seed;
uniform float time;
uniform vec4 shadowColor;
uniform float shadowOffset;
#define TURN 6.28318531

vec2 toMap(vec2 p) { return (p + extra) / (size + 2.0 * extra); }
vec4 letters(vec2 p) { return texture2D(lettersMap, toMap(p)) / maxAlpha; }
float edge(vec2 p) { return texture2D(edgeMap, toMap(p)).a / maxAlpha; }
vec4 halo(vec2 p) { return texture2D(haloMap, toMap(p)) / maxAlpha; }

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float top = mod(cell.y, 60.0);
  float bottom = mod(cell.y + 1.0, 60.0);
  return mix(
    mix(hash(vec2(cell.x, top)), hash(vec2(cell.x + 1.0, top)), f.x),
    mix(hash(vec2(cell.x, bottom)), hash(vec2(cell.x + 1.0, bottom)), f.x),
    f.y);
}

vec3 colorOf(vec4 pixel) { return pixel.rgb / max(pixel.a, 0.004); }
vec2 originOf(vec3 color, float limit) {
  if (isGradient > 0.5) {
    return vec2(hasStroke * smoothstep(0.35, 0.1, distance(color, strokeColor)), 0.0);
  }
  vec3 path = strokeColor - textColor;
  float along = hasStroke * clamp(dot(color - textColor, path) / max(dot(path, path), 0.01), 0.0, 1.0);
  float other = smoothstep(0.12, limit, distance(color, textColor + path * along));
  return vec2(along * (1.0 - other), other);
}
vec3 tint(vec3 color, vec2 origin, vec3 own) {
  return mix(color, mix(mix(own, strokeColor, origin.x), color, origin.y), isAutoColor);
}
vec3 glow(vec4 around, vec3 own) {
  vec3 color = colorOf(around);
  return mix(mix(textColor, own, isAutoColor), color, max(isGradient, originOf(color, 0.7).y));
}
vec4 over(vec4 above, vec4 below) { return above + below * (1.0 - above.a); }
float inLine(float y) {
  return clamp((fract((y - lines.x) / lines.y) - 0.5) * lines.y / 1.22 + 0.5, 0.0, 1.0);
}

float star(vec2 p, float radius) {
  vec2 q = abs(p) / radius;
  return smoothstep(1.0, 0.5, sqrt(q.x) + sqrt(q.y)) + 0.55 * exp(-dot(q, q) * 22.0);
}
float starLight(vec2 p, float cellSize, float radius, float period, float minEdge) {
  float light = 0.0;
  vec2 base = floor(p / cellSize);
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 cell = base + vec2(float(i), float(j));
      float life = time / period + hash(cell + seed);
      float birth = mod(floor(life), 15.0 / period);
      float age = fract(life);
      vec2 place = vec2(hash(cell + birth * 17.0 + seed), hash(cell + birth * 17.0 + 51.0));
      vec2 center = (cell + 0.15 + 0.7 * place) * cellSize;
      float glow = sin(3.14159 * age);
      glow *= glow * step(minEdge, edge(center)) * step(0.35, hash(cell + birth * 5.0 + 2.0));
      if (glow > 0.01) {
        float turn = (age - 0.5) * 0.7;
        vec2 q = p - center;
        q = vec2(cos(turn) * q.x - sin(turn) * q.y, sin(turn) * q.x + cos(turn) * q.y);
        light += glow * star(q, radius * (0.4 + 0.6 * hash(cell + birth + 8.0)));
      }
    }
  }
  return min(light, 1.0);
}`;

/**
 * Cómo mueve un filtro las letras: `warp` dice de dónde sale cada punto, y
 * `kept`, si queda algo en él. La sombra pasa por lo mismo, así que se ondula y
 * se deshace con las letras. Los que no salen aquí no las mueven.
 *
 * - dissolve: cada 5 s se va en trocitos hacia arriba a la derecha y vuelve.
 * - glitch: en cada vuelta de 3 s, dos ráfagas de cortes que se desplazan.
 */
const WARPS: Partial<Record<TextFilterId, string>> = {
  dissolve: `
float gone(vec2 p) {
  float t = mod(time, 5.0);
  float all = smoothstep(2.0, 3.3, t) * (1.0 - smoothstep(3.5, 4.8, t));
  return clamp(all * 1.7 - 0.7 * p.x / size.x, 0.0, 1.0);
}
vec2 warp(vec2 p) {
  float amount = gone(p);
  float luck = hash(floor(p / 0.042));
  return p - vec2(0.8, -0.45) * amount * amount * luck - vec2(0.0, 0.12) * amount * sin(TURN * luck);
}
float kept(vec2 p) {
  float amount = gone(p);
  return step(amount, hash(floor(p / 0.042) + 3.0) * 0.96 + 0.02) * (1.0 - amount * amount * 0.4);
}`,
  glitch: `
float burst() {
  float t = mod(time, 3.0);
  return max(step(t, 0.42), step(1.7, t) * step(t, 1.9));
}
vec2 warp(vec2 p) {
  float frame = floor(time * 12.0 + 0.5);
  float slice = floor(p.y / 0.13);
  float shift = (hash(vec2(slice + 5.0, frame)) - 0.5) * 0.7;
  return p + vec2(shift * step(0.55, hash(vec2(slice, frame))) * burst(), 0.0);
}`,
  waves: `
vec2 warp(vec2 p) {
  float phase = TURN * time * 6.0 / 15.0;
  return p + vec2(0.03 * sin(p.y * 7.0 + phase), 0.1 * sin(p.x * 2.1 - phase));
}`,
  scribble: `
vec2 warp(vec2 p) {
  float frame = floor(time * 6.0 + 0.5);
  vec2 q = p * 4.5 + frame * vec2(3.7, 1.9);
  return p + (vec2(noise(q), noise(q + 31.0)) - 0.5) * 0.085;
}`,
};

const DEFAULT_WARP = "vec2 warp(vec2 p) { return p; }";
const DEFAULT_KEPT = "float kept(vec2 p) { return 1.0; }";

/** Lo que pinta cada filtro en el punto `p`, sin la sombra. */
const PAINTS: Record<TextFilterId, string> = {
  // Granos que titilan, un borde que late despacio y estrellas pequeñas.
  glitter: `
vec4 paint(vec2 p) {
  vec4 text = letters(p);
  vec3 plain = colorOf(text);
  vec2 origin = originOf(plain, 0.3);
  vec3 color = tint(plain, origin, vec3(1.0, 0.74, 0.26));
  vec2 grain = floor(p / 0.034);
  float luck = hash(grain);
  float twinkle = 0.5 + 0.5 * sin(TURN * (luck * 7.0 + time * (6.0 + floor(luck * 4.0) * 2.0) / 15.0));
  vec3 grains = color * (0.68 + 0.5 * luck) + pow(twinkle, 14.0) * vec3(1.0, 0.95, 0.82) * step(0.45, hash(grain + 9.0));
  color = mix(grains, color, origin.x);
  float rim = smoothstep(0.03, 0.3, edge(p)) * (0.35 + 0.3 * sin(TURN * time * 9.0 / 15.0));
  vec4 result = over(vec4(min(color, 1.0), 1.0) * text.a, vec4(mix(min(color, 1.0), vec3(1.0), 0.65), 1.0) * rim);
  return over(vec4(1.0, 0.97, 0.86, 1.0) * starLight(p, 0.36, 0.17, 1.5, 0.25), result);
}`,

  dissolve: `
vec4 paint(vec2 p) { return letters(warp(p)) * kept(p); }`,

  // Un halo suave y estrellas grandes y pequeñas.
  sparkles: `
vec4 paint(vec2 p) {
  vec4 around = halo(p);
  vec3 color = glow(around, vec3(1.0, 0.76, 0.32));
  float light = (1.0 - exp(-around.a * 1.5)) * (0.6 + 0.15 * sin(TURN * time * 3.0 / 15.0));
  vec4 result = over(letters(p), vec4(color, 1.0) * light);
  float stars = starLight(p, 1.05, 0.8, 2.5, 0.3) * 0.85 + starLight(p + 7.0, 0.5, 0.3, 1.5, 0.3);
  return over(vec4(mix(color, vec3(1.0), 0.72), 1.0) * min(stars, 1.0), result);
}`,

  // El centro del tubo, blanco; alrededor, su color. Cada 5 s falla un momento.
  neon: `
vec4 paint(vec2 p) {
  vec4 text = letters(p);
  vec4 around = halo(p);
  vec3 plain = colorOf(text);
  vec2 origin = originOf(plain, 0.3);
  vec3 color = glow(around, vec3(1.0, 0.13, 0.5));
  color /= max(max(color.r, max(color.g, color.b)), 0.45);
  float inside = edge(p);
  float t = mod(time + hash(vec2(seed, 2.0)) * 5.0, 5.0);
  float failure = 0.6 * (smoothstep(0.0, 0.04, t) - smoothstep(0.12, 0.16, t) + smoothstep(0.3, 0.34, t) - smoothstep(0.62, 0.7, t));
  float power = (0.9 + 0.1 * sin(TURN * time * 6.0 / 15.0)) * (1.0 - failure);
  vec3 tube = mix(color, vec3(1.0), (0.5 + 0.5 * smoothstep(0.45, 0.9, inside)) * (1.0 - failure)) * (1.0 - 0.45 * failure);
  tube = mix(tube, plain, origin.x + origin.y);
  float light = (1.0 - exp(-around.a * 2.6)) * power * 0.8 + smoothstep(0.02, 0.5, inside) * 0.6 * power;
  return over(vec4(tube, 1.0) * text.a, vec4(color, 1.0) * min(light, 1.0));
}`,

  // Una franja de luz inclinada, y otra más fina detrás, cruza el texto cada 3 s.
  shine: `
vec4 paint(vec2 p) {
  vec4 text = letters(p);
  vec4 around = halo(p);
  vec3 own = vec3(0.27, 0.62, 1.0);
  vec3 plain = colorOf(text);
  float along = p.x + 0.38 * p.y;
  float head = mix(-1.0, size.x + size.y * 0.38 + 1.5, fract(time / 3.0) * 1.25);
  float band = smoothstep(0.42, 0.12, abs(along - head));
  float trail = smoothstep(0.16, 0.05, abs(along - head + 0.8));
  vec3 color = mix(mix(tint(plain, originOf(plain, 0.3), own), vec3(1.0, 0.98, 0.86), trail * 0.8), vec3(1.0), band);
  float light = (1.0 - exp(-around.a * 1.7)) * (0.5 + 0.4 * band);
  return over(vec4(color, 1.0) * text.a, vec4(mix(glow(around, own) * 0.75, vec3(1.0), band), 1.0) * light);
}`,

  // Letras de videojuego: cuadros, brillo arriba, contorno y sombra negros. Saltan un cuadro.
  pixel: `
#define CELL 0.072
float solid(vec2 p) { return step(0.5, letters(p).a); }
vec4 paint(vec2 p) {
  vec2 cell = floor(p / CELL);
  cell.y += step(0.5, fract(time));
  vec2 q = (cell + 0.5) * CELL;
  vec4 text = letters(q);
  float up = solid(q - vec2(0.0, CELL));
  float left = solid(q - vec2(CELL, 0.0));
  float around = max(max(up, left), max(solid(q + vec2(0.0, CELL)), solid(q + vec2(CELL, 0.0))));
  around = max(around, max(solid(q - CELL), solid(q - 2.0 * CELL)));
  around = max(around, max(solid(q + vec2(CELL, -CELL)), solid(q + vec2(-CELL, CELL))));
  vec3 plain = colorOf(text);
  vec2 origin = originOf(plain, 0.3);
  vec3 color = tint(plain, origin, vec3(1.0, 0.5, 0.08));
  float y = inLine(q.y) * 1.25 - 0.1 + 0.13 * mod(cell.x + cell.y, 2.0);
  y = floor((y + 0.08 * sin(TURN * floor(time * 4.0) / 20.0 + q.x)) * 5.0) / 5.0;
  vec3 dark = color * vec3(0.82, 0.32, 0.42);
  vec3 bright = mix(color, vec3(1.0, 1.0, 0.35), 0.7);
  color = y < 0.5 ? mix(dark, color, clamp(y * 2.0, 0.0, 1.0)) : mix(color, bright, clamp(y * 2.0 - 1.0, 0.0, 1.0));
  color = mix(color, vec3(1.0, 0.97, 0.85), 0.78 * max(1.0 - up, 1.0 - left) * (0.45 + 0.55 * (1.0 - up)));
  color = mix(color, plain, origin.x);
  return text.a > 0.5 ? vec4(color, 1.0) : vec4(0.05, 0.03, 0.06, 1.0) * around;
}`,

  // El rojo y el azul se separan, con líneas de barrido.
  glitch: `
vec4 paint(vec2 p) {
  vec2 q = warp(p);
  float force = burst();
  float gap = 0.028 + 0.05 * force;
  vec4 text = letters(q);
  text.rgb *= 1.0 - 0.22 * step(0.5, fract(p.y / 0.05)) * (0.4 + force);
  float red = letters(q + vec2(gap, gap * 0.3)).a;
  float cyan = letters(q - vec2(gap, gap * 0.3)).a;
  return over(text, over(vec4(1.0, 0.05, 0.38, 1.0) * red * 0.9, vec4(0.0, 0.92, 1.0, 1.0) * cyan * 0.9));
}`,

  // Los colores pasan por las letras, con un reflejo que los sigue.
  rainbow: `
vec4 paint(vec2 p) {
  vec4 text = letters(p);
  float hue = p.x * 0.13 + p.y * 0.16 - time / 5.0;
  vec3 color = 0.62 + 0.4 * cos(TURN * (hue + vec3(0.0, 0.33, 0.67)));
  float gloss = smoothstep(0.75, 1.0, sin(p.x * 1.7 - p.y * 0.8 - TURN * time * 5.0 / 15.0));
  vec3 own = colorOf(text);
  vec2 origin = originOf(own, 0.3);
  vec3 painted = mix(mix(color, vec3(1.0), gloss * 0.55), own, origin.x + origin.y);
  float light = 1.0 - exp(-halo(p).a * 1.3);
  return over(vec4(min(painted, 1.0), 1.0) * text.a, vec4(min(color, 1.0), 1.0) * light * 0.55);
}`,

  // Llamas que suben desde las letras: su halo, estirado hacia arriba y roto con ruido.
  fire: `
vec4 paint(vec2 p) {
  vec4 text = letters(p);
  vec3 color = glow(halo(p), vec3(1.0, 0.36, 0.04));
  float slow = noise(vec2(p.x * 3.6, p.y * 2.6 + time * 4.0));
  float quick = noise(vec2(p.x * 8.0 + 5.0, p.y * 5.0 + time * 8.0));
  float fine = noise(vec2(p.x * 17.0 + 2.0, p.y * 9.0 + time * 12.0));
  float roughness = slow * 0.5 + quick * 0.32 + fine * 0.18;
  float heat = 0.0;
  float height = 0.0;
  float total = 0.0001;
  for (int i = 0; i < 8; i++) {
    float k = float(i) / 7.0;
    float sway = ((slow - 0.5) * 0.34 + (quick - 0.5) * 0.16) * k;
    float below = halo(p + vec2(sway, k * 0.72)).a * (1.0 - k * 0.45);
    float weight = below * below * below;
    heat = max(heat, below);
    height += k * weight;
    total += weight;
  }
  height /= total;
  float flame = smoothstep(0.0, 0.42, heat * 1.25 - 0.16 - (1.0 - roughness) * (0.28 + 0.72 * height) * 0.95);
  vec3 hot = mix(color, vec3(1.0, 0.92, 0.45), 0.75);
  vec3 flameColor = mix(color * vec3(0.85, 0.35, 0.3), mix(color, hot, flame), smoothstep(0.1, 0.75, flame));
  vec3 lit = mix(mix(vec3(1.0, 0.97, 0.75), hot, 0.4), color, smoothstep(0.3, 0.95, inLine(p.y) + 0.22 * (slow - 0.5)));
  vec3 own = colorOf(text);
  vec2 origin = originOf(own, 0.3);
  return over(vec4(mix(lit, own, origin.x + origin.y), 1.0) * text.a, vec4(flameColor, 1.0) * flame * 0.95);
}`,

  // Cromo: el cielo arriba y el suelo abajo, con relieve en los bordes y un destello.
  metal: `
vec4 paint(vec2 p) {
  vec4 text = letters(p);
  vec3 own = colorOf(text);
  vec2 origin = originOf(own, 0.3);
  vec3 color = tint(own, origin, vec3(0.86, 0.9, 1.0));
  float e = 0.045;
  vec2 slope = vec2(edge(p + vec2(e, 0.0)) - edge(p - vec2(e, 0.0)), edge(p + vec2(0.0, e)) - edge(p - vec2(0.0, e)));
  float y = clamp(inLine(p.y) * 1.08 - 0.04 + slope.y * 0.3 + 0.05 * sin(p.x * 1.6 - TURN * time * 3.0 / 15.0), 0.0, 1.0);
  vec3 sky = mix(vec3(0.42, 0.5, 0.62), vec3(1.05), smoothstep(0.0, 0.5, y));
  vec3 ground = mix(vec3(0.36, 0.36, 0.44), vec3(1.0, 0.97, 0.94), smoothstep(0.52, 1.0, y));
  vec3 chrome = mix(sky, ground, smoothstep(0.505, 0.535, y));
  chrome *= mix(vec3(1.0), color * 1.15, 0.85);
  chrome += max(0.0, -slope.y - slope.x * 0.6) * 0.3;
  float glint = mix(-1.0, size.x + 2.0, fract(time / 3.0) * 1.2);
  chrome += smoothstep(0.22, 0.0, abs(p.x + 0.4 * p.y - glint)) * 0.55;
  chrome = mix(min(chrome, 1.0), own, origin.x + origin.y);
  float rim = smoothstep(0.05, 0.35, edge(p - vec2(0.02, 0.045))) * 0.75;
  return over(vec4(chrome, 1.0) * text.a, vec4(color * 0.12, 1.0) * rim);
}`,

  // Las letras se mecen, con luz en las crestas.
  waves: `
vec4 paint(vec2 p) {
  vec4 text = letters(warp(p));
  float crest = max(0.0, cos(p.x * 2.1 - TURN * time * 6.0 / 15.0));
  crest *= 1.0 - originOf(colorOf(text), 0.3).x;
  return vec4(mix(text.rgb, vec3(text.a), crest * 0.28), text.a);
}`,

  // El borde y un rayado a mano, que tiembla.
  scribble: `
vec4 paint(vec2 p) {
  vec2 q = warp(p);
  float frame = floor(time * 6.0 + 0.5);
  float hatch = (q.x + q.y * 1.3) / 0.115 + (noise(p * 2.5 + frame * vec2(3.7, 1.9)) - 0.5) * 1.4 + hash(vec2(frame, 2.0));
  float stroke = smoothstep(0.62, 0.38, abs(fract(hatch) - 0.5) * 2.0);
  float outline = 1.0 - smoothstep(0.62, 0.84, edge(q));
  return letters(q) * max(outline, stroke * 0.95);
}`,
};

/** Las letras y, debajo, su sombra, si el texto la tiene. */
const MAIN = `
void main() {
  vec2 p = uv * (size + 2.0 * extra) - extra;
  vec4 result = paint(p);
  if (shadowColor.a > 0.0) {
    vec2 q = p - shadowOffset;
    float shadow = texture2D(shadowMap, toMap(warp(q))).a / maxAlpha * kept(q);
    result = over(result, shadowColor * shadow);
  }
  gl_FragColor = result * maxAlpha;
}`;

/** El shader de un filtro: cada uno es un programa, que solo lleva lo suyo. */
export const textFilterShader = (filter: TextFilterId) => {
  const warp = WARPS[filter] ?? DEFAULT_WARP;
  return [
    COMMON,
    warp,
    warp.includes("float kept") ? "" : DEFAULT_KEPT,
    PAINTS[filter],
    MAIN,
  ].join("\n");
};
