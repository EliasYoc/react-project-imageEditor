import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { Button } from "../../../components/ui/Button";
import { ConfirmDialog } from "../../../components/ui/Dialog";
import { drawingSaver } from "../../autosave";
import { useUpdateStore } from "../stores/updateStore";
import { applyUpdate } from "../utils/registerUpdates";

/**
 * "Actualizar": solo aparece cuando hay una versión nueva que no se aplicó
 * sola (ver `registerUpdates`). Actualizar recarga la página: antes se guarda
 * el dibujo, que se puede seguir después. Solo si no se pudo guardar (p. ej.
 * un video que no cabe) se pide confirmación antes de perderlo.
 */
const UpdateButton = () => {
  const isReady = useUpdateStore((state) => state.isReady);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  if (!isReady) return null;

  const saveAndUpdate = async () => {
    if (await drawingSaver.saveNow()) applyUpdate();
    else setIsConfirmOpen(true);
  };

  return (
    <>
      <Button
        variant="primary"
        size="sm"
        aria-label="Actualizar a la versión nueva"
        onClick={() => void saveAndUpdate()}
      >
        <RefreshCw aria-hidden="true" />
        Actualizar
      </Button>
      <ConfirmDialog
        open={isConfirmOpen}
        onOpenChange={setIsConfirmOpen}
        title="¿Actualizar ahora?"
        description="Se perderá el dibujo actual. Si quieres conservarlo, expórtalo antes."
        confirmLabel="Actualizar"
        isDestructive
        onConfirm={applyUpdate}
      />
    </>
  );
};

export default UpdateButton;
