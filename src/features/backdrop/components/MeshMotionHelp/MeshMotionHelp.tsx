import { InfoTooltip } from "../../../../components/ui/Tooltip";
import styles from "./MeshMotionHelp.module.css";

/**
 * El icono de ayuda de «Todas las manchas», con las manchas animadas: cómo
 * se juntan su Velocidad y su Recorrido con los de cada mancha. Sale de
 * `meshMotion.ts`: al 50 % (el valor inicial), cada mancha se mueve con lo
 * suyo, sin aumentar ni reducir.
 */
const MeshMotionHelp = () => (
  <InfoTooltip label="Sobre el movimiento de todas las manchas">
    <div className={styles.text}>
      <p>
        Esta Velocidad y este Recorrido se multiplican por los que pusiste en
        cada mancha.
      </p>
      <p>
        Con 50&nbsp;%, cada mancha se mueve tal como la configuraste. Más de
        50&nbsp;% aumenta el movimiento de todas; menos, lo reduce. Con 0&nbsp;%
        no se mueve ninguna.
      </p>
      <p>
        Por ejemplo: si una mancha tiene Velocidad 50&nbsp;% y aquí pones
        100&nbsp;%, irá más rápido que antes, y las demás también.
      </p>
    </div>
  </InfoTooltip>
);

export default MeshMotionHelp;
