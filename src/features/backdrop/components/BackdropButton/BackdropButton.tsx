import { Layers } from "lucide-react";
import { useState } from "react";
import { Panel } from "../../../../components/ui/Panel";
import { SegmentedButton } from "../../../../components/ui/Segmented";
import BackdropHelp from "../BackdropHelp/BackdropHelp";
import BackdropPanel from "../BackdropPanel/BackdropPanel";

/**
 * "Fondo": abre su panel. Va en el selector de modo de la cabecera, a la
 * derecha de "Texto", con el aspecto de un modo, pero no es uno: no cambia el
 * modo ni queda marcado. Con `isIconOnly` (el móvil) solo muestra el icono.
 */
const BackdropButton = ({ isIconOnly = false }: { isIconOnly?: boolean }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <SegmentedButton
        label="Fondo"
        icon={Layers}
        isIconOnly={isIconOnly}
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
      />
      <Panel
        open={isOpen}
        onOpenChange={setIsOpen}
        title="Fondo"
        icon={Layers}
        headerAction={<BackdropHelp />}
      >
        <BackdropPanel />
      </Panel>
    </>
  );
};

export default BackdropButton;
