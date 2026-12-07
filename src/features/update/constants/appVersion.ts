import { formatVersionLabel } from "../utils/versionLabel";

/** La versión de la app que se está usando, para mostrarla (menú ⋮ del editor). */
export const APP_VERSION_LABEL = formatVersionLabel(new Date(__BUILD_TIME__));
