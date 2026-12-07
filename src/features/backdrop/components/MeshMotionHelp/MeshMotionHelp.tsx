import { InfoTooltip } from "../../../../components/ui/Tooltip";
import styles from "./MeshMotionHelp.module.css";

/**
 * El icono de ayuda de «Todas las manchas», con las manchas animadas: cómo
 * se juntan su Velocidad y su Recorrido con los de cada mancha. Las cifras
 * salen de `meshMotion.ts` (velocidad ×4 y recorrido ×2 al 100 %).
 */
const MeshMotionHelp = () => (
  <InfoTooltip label="Sobre el movimiento de todas las manchas">
    <div className={styles.text}>
      <p>
        Velocidad y Recorrido de aquí cambian todas las manchas a la vez, sin
        tocar los de cada una.
      </p>
      <p>
        En 50&nbsp;% se mueven a su ritmo normal. En 100&nbsp;% van 4 veces más
        rápido y se alejan el doble. En 0&nbsp;% no se mueve ninguna.
      </p>
      <p>Una mancha que iba más rápido que otra lo sigue haciendo.</p>
    </div>
  </InfoTooltip>
);

export default MeshMotionHelp;
