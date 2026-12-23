import { useId, type ReactNode } from "react";
import styles from "./NotificationTextField.module.css";

interface NotificationTextFieldProps {
  label: ReactNode;
  value: string;
  maxLength: number;
  placeholder?: string;
  /** Varias líneas (la descripción). */
  isMultiline?: boolean;
  /** Vacío y obligatorio: se marca en rojo y se dice debajo. */
  error?: string | null;
  onChange: (value: string) => void;
}

/** Un texto de la notificación: el título, la descripción o el de «cargando». */
const NotificationTextField = ({
  label,
  value,
  maxLength,
  placeholder,
  isMultiline = false,
  error = null,
  onChange,
}: NotificationTextFieldProps) => {
  const id = useId();
  const errorId = useId();
  const fieldProps = {
    id,
    className: styles.input,
    value,
    maxLength,
    placeholder,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? errorId : undefined,
  };
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      {isMultiline ? (
        <textarea
          {...fieldProps}
          rows={2}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <input
          {...fieldProps}
          type="text"
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {error && (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
};

export default NotificationTextField;
