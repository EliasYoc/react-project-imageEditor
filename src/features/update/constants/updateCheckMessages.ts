import type { ToastKind } from "../../../components/ui/Toast";
import type { UpdateCheckResult } from "../utils/registerUpdates";

/** El aviso que responde a "Buscar actualizaciones", según lo que encontró. */
export const UPDATE_CHECK_MESSAGES: Record<
  UpdateCheckResult,
  { kind: ToastKind; title: string }
> = {
  upToDate: { kind: "success", title: "Ya tienes la última versión" },
  downloading: {
    kind: "success",
    title: "Hay una versión nueva: en unos segundos aparecerá «Actualizar»",
  },
  ready: {
    kind: "success",
    title: "Hay una versión nueva: pulsa «Actualizar»",
  },
  offline: {
    kind: "error",
    title: "Sin conexión: no se pudo buscar una versión nueva",
  },
  failed: {
    kind: "error",
    title: "No se pudo buscar una versión nueva. Inténtalo más tarde",
  },
};
