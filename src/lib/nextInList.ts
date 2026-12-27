/** El que sigue a `current` en `list` (tras el último, el primero). */
export const nextInList = <T>(list: readonly T[], current: T): T =>
  list[(list.indexOf(current) + 1) % list.length];
