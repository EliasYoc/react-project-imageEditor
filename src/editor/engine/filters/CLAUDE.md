# Filtros que van lentos

Detalle de la regla 11 del `CLAUDE.md` de la raíz.

Cuando el dueño diga que un filtro de foto va lento, Claude revisa ese filtro y, si le conviene, **recomienda** pintarlo en el lienzo con menos resolución, como Burbujas. **No lo aplica sin permiso**, ni a ese filtro ni a los demás por adelantado.

- **La medida:** en el lienzo, solo mientras el filtro se mueve y con fotos de más píxeles que una Full HD, se pinta al 40 % de ancho y de alto y se estira suavizado. En pausa, en las miniaturas y al exportar sale siempre a la resolución completa. Está en `src/editor/engine/filters/paintFilter.ts`: `MOVING_REDUCE_ABOVE_PIXELS` (una fila por filtro; `Infinity` = nunca) y `MOVING_RESOLUTION` (0,4, común a todos). Si un filtro necesita otro porcentaje, la tabla tiene que guardar también la resolución de cada uno.
- **Antes de recomendarla,** lee la rama del filtro en `shader.ts` y di qué se vería peor. Los detalles finos son lo que más sufre: en Tele, las líneas de barrido y el ruido por píxel se emborronan o forman franjas (quizá mejor el 50 % o nada); en Vidriera, las juntas de plomo se ven más suaves; Mojado, con ondas suaves y grandes, la aguanta bien.
- **Si el dueño la aprueba,** se hace como cualquier tarea: su commit, sus tests y la documentación.
