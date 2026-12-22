---
name: antes-de-proponer
description: Úsala antes de proponer una feature mediana o grande, una biblioteca nueva o una API del navegador que la app no usa todavía, y antes y después de instalar un paquete de npm. Dice dónde documentarse, qué comprobar, qué licencias se aceptan y cómo verificarlas en el build.
---

# Antes de proponer

Detalle de las reglas 3 («Licencias») y 13 del `CLAUDE.md` de la raíz. Las referencias a otras reglas son a ese archivo.

## Licencias

La app publica en `/licencias.txt` las licencias de lo que lleva dentro (`scripts/licenses.js`). Las bibliotecas y las fuentes de npm se añaden solas en cada build.

- **Antes de instalar, mira la licencia del paquete** y la de los que trae consigo:
  - **MIT, ISC, BSD, 0BSD, Apache 2.0 y OFL** (fuentes): se pueden usar; basta con decirlo.
  - **MPL 2.0 y LGPL:** explica al dueño qué piden antes de que decida.
  - **GPL, AGPL, «solo uso no comercial» o sin licencia:** avísale de que pueden obligar a publicar el código de la app o impedir cobrar por ella, y recomienda otra opción.
- **Después de instalar,** haz el build y comprueba que el paquete sale en `build/licencias.txt`, si llega al navegador (las herramientas de desarrollo no salen). Si el build falla porque no trae el texto de su licencia, añádelo en `scripts/licenses.js`.
- **Lo que no viene de npm no se añade solo:** código copiado, iconos, imágenes, sonidos o fuentes sueltas, y los paquetes del service worker (Workbox). Mira su licencia igual y, si pide conservar el aviso, añádelo a mano en `scripts/licenses.js`.

## Documentación antes de proponer

- **Cuándo:** antes de proponer una feature compleja (regla 8, «Mediano» o «Grande»), una biblioteca nueva o una API del navegador que la app no usa todavía. No hace falta para tareas pequeñas ni para código que la app ya usa igual.
- **Dónde, en este orden:**
  1. Lo instalado: los tipos y el `CHANGELOG` de la versión que hay en `node_modules`.
  2. La documentación oficial de la biblioteca o la API (MDN para el navegador).
  3. Para el soporte en navegadores, MDN o caniuse.
- **Qué comprobar:** que la API existe en la versión instalada; el peso en gzip (bundlephobia o pkg-size), la licencia y la fecha de la última versión, si se propone instalar algo (regla 3); y el soporte en Chrome, Safari y Firefox, incluido el móvil. Si la documentación contradice lo que Claude recuerda, manda la documentación.
- **Sin gastar de más:** como mucho unas 3 consultas por propuesta, con la búsqueda normal y leyendo páginas concretas, sin subagentes. Si no alcanza, se dice en la propuesta.
- **En la propuesta:** di qué se comprobó y dónde (con el enlace), y qué no se pudo comprobar.
