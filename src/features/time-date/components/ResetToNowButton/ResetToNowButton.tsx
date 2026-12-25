import { RotateCcw } from "lucide-react";
import { Button } from "../../../../components/ui/Button";
import styles from "./ResetToNowButton.module.css";

interface ResetToNowButtonProps {
  /** «Ahora» o «Hoy». */
  label: string;
  onClick: () => void;
}

/** «Ahora» o «Hoy»: vuelve a la hora o la fecha actual, una vez. */
const ResetToNowButton = ({ label, onClick }: ResetToNowButtonProps) => (
  <Button className={styles.button} size="sm" onClick={onClick}>
    <RotateCcw size={16} aria-hidden />
    {label}
  </Button>
);

export default ResetToNowButton;
