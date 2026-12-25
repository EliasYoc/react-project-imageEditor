---
name: refactor
description: Úsala cuando el dueño pida un refactor (reorganizar, renombrar, mover o simplificar código sin cambiar lo que hace la app), antes de proponerlo. Dice cómo plantearlo, qué modelo recomendar y cómo evaluar el resultado.
---

# Refactor

Detalle de la regla 7 del `CLAUDE.md` de la raíz. Las referencias a otras reglas son a ese archivo.

El objetivo de un refactor es que el código quede **organizado y fácil de entender para un desarrollador**.

- **Antes de empezar, propón.** Explica qué cambiarías y por qué, con sus ventajas e inconvenientes, y espera la respuesta del dueño.
- **Si una biblioteca lo resuelve mejor**, sugiérela en esa propuesta: que mejore el rendimiento, simplifique el código o resuelva algo que JavaScript o TypeScript no resuelven bien. Instalarla sigue las reglas 2 y 3: di qué aporta, su peso, su mantenimiento y su licencia, y no la instales sin permiso.
- **Legible antes que corto.** Si un código más largo se entiende mejor que uno corto y difícil de leer, usa el largo (ver la regla 9).
- **Al terminar, evalúa el resultado.** Di si el cambio fue una buena opción o no, qué mejoró, qué no y qué harías después: tus conclusiones, con sinceridad.

## Modelo para un refactor

El modelo de la conversación lo elige el dueño (`/model`). Antes de empezar un refactor, Claude le recuerda cuál conviene:

- **Pequeño o mecánico** (renombrar, mover archivos, sacar una función repetida, ordenar imports): **Sonnet** con esfuerzo _medium_.
- **Mediano** (reorganizar una feature, cambiar cómo se comunica un componente con el store): **Sonnet** con esfuerzo _high_, u **Opus** si toca código delicado (el lienzo, los pinceles, la exportación).
- **Grande o de arquitectura** (el store, el motor de pinceles, una versión mayor de TypeScript): **Opus** con esfuerzo _high_ para el plan. Para ejecutarlo se sigue lo mismo que en una tarea grande (regla 8): Opus si toca código delicado; si no, `/clear` y **Sonnet**, paso a paso desde el archivo del plan.

Un refactor no cambia lo que hace la app: lo vigilan los tests que ya existen y normalmente no necesita tests nuevos.
