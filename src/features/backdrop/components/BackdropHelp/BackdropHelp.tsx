import { InfoTooltip } from "../../../../components/ui/Tooltip";
import styles from "./BackdropHelp.module.css";

/** El icono de ayuda de la cabecera del panel «Fondo»: qué es un fondo. */
const BackdropHelp = () => (
  <InfoTooltip label="Sobre el fondo">
    <div className={styles.text}>
      <p>Solo puedes usar un fondo: elegir otro reemplaza al anterior.</p>
      <p>El fondo se pone encima del lienzo, la foto o el video principal.</p>
      <p>
        No afecta a los trazos, los textos, los stickers ni lo demás que añadas.
      </p>
      <p>En «Degradado» puedes usar filtros solo si has adjuntado una foto.</p>
    </div>
  </InfoTooltip>
);

export default BackdropHelp;
