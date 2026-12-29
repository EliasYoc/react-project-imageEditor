import { CircleQuestionMark } from "lucide-react";
import type { ReactNode } from "react";
import { Accordion, AccordionItem } from "../../../../components/ui/Accordion";
import { Dialog } from "../../../../components/ui/Dialog";
import styles from "./InsertHelpDialog.module.css";

export interface InsertHelpDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Enlace a otra web: se abre en una pestaña nueva, sin dejar el editor. */
const ExternalLink = ({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) => (
  <a
    className={styles.link}
    href={href}
    target="_blank"
    rel="noopener noreferrer"
  >
    {children}
  </a>
);

/** Un tipo de archivo: su título y cómo se usa o se consigue. */
const FileType = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <div>
    <h4 className={styles.fileTitle}>{title}</h4>
    <p className={styles.text}>{children}</p>
  </div>
);

/** Un elemento que crea la propia app: qué es y cómo se usa. */
const InsertedElement = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <AccordionItem title={title}>
    <p className={styles.text}>{children}</p>
  </AccordionItem>
);

/**
 * Qué se puede insertar con cada opción del menú «Insertar», y cómo conseguir
 * GIFs y stickers. Se abre con su botón ?, en el mismo menú.
 */
const InsertHelpDialog = ({ open, onOpenChange }: InsertHelpDialogProps) => (
  <Dialog
    open={open}
    onOpenChange={onOpenChange}
    title="¿Qué puedo insertar?"
    icon={CircleQuestionMark}
  >
    <div className={styles.sections}>
      <Accordion>
        <AccordionItem title="Archivos">
          <div className={styles.fileTypes}>
            <FileType title="Imágenes (PNG, JPG, WebP…)">
              Se insertan quietas.
            </FileType>
            <FileType title="GIFs (.gif, y también WebP o PNG animados)">
              En Safari (iPhone y Mac) se ven quietos y algunos navegadores
              móviles no permiten insertarlos.
            </FileType>
            <FileType title="Stickers Lottie (.json)">
              Animaciones vectoriales, nítidas a cualquier tamaño. Hay gratis en{" "}
              <ExternalLink href="https://lottiefiles.com/free-animations">
                LottieFiles
              </ExternalLink>{" "}
              («Download» → «Lottie JSON»; puede pedir una cuenta gratuita) y en
              los{" "}
              <ExternalLink href="https://googlefonts.github.io/noto-emoji-animation/">
                emojis animados de Google (Noto)
              </ExternalLink>
              .
            </FileType>
            <FileType title="Stickers de Telegram (.tgs)">
              Son stickers Lottie comprimidos. Para conseguirlos, en Telegram
              busca un bot que se encargue de convertir los stickers animados a
              .tgs (algunos bots también convierten Stickers a .json). Descarga
              el archivo y en este editor lo puedes insertar.
            </FileType>
          </div>
        </AccordionItem>
        <InsertedElement title="Marco">
          Una foto con marco: Polaroid, cuadro, tendedero… Elige una o varias.
          Puedes ponerle título y mostrar la fecha en que se tomó; si la foto no
          la trae, la pones tú. Si ya está seleccionado, al tocarlo cambia de
          diseño.
        </InsertedElement>
        <InsertedElement title="Notificaciones">
          Avisos como los de un teléfono: aparecen, se quedan unos segundos y se
          van. Puedes poner hasta 10, uno detrás de otro, y salen animados al
          exportar como video.
        </InsertedElement>
        <InsertedElement title="Audio">
          Archivos MP3, M4A, WAV, OGG o FLAC. Uno por documento; eliges un trozo
          de 15 a 60 s y sale al exportar como video. En un video todavía no se
          puede añadir. Las canciones de Spotify, Apple Music o YouTube Music no
          se pueden usar: no son archivos.
        </InsertedElement>
        <InsertedElement title="Clima">
          Un sticker con el clima que elijas (soleado, lluvia, nieve…) y la
          temperatura que escribas: no es el clima real. Puede estar quieto o
          animado, y solo hay uno por documento. Si ya está seleccionado, al
          tocarlo cambia de diseño.
        </InsertedElement>
        <InsertedElement title="Fecha">
          Un sticker con la fecha de hoy o la que elijas, en 8 diseños
          (calendario, sello, etiqueta…). Puedes poner varios. Si ya está
          seleccionado, al tocarlo cambia de diseño.
        </InsertedElement>
        <InsertedElement title="Hora">
          Un sticker con la hora de ahora o la que escribas, en 8 diseños
          (píldora, agujas, neón…). La hora no avanza: se queda la que pongas.
          Puede estar quieto o animado, y puedes poner varios. Si ya está
          seleccionado, al tocarlo cambia de diseño.
        </InsertedElement>
      </Accordion>
    </div>
  </Dialog>
);

export default InsertHelpDialog;
