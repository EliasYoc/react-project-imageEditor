import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { getFont } from "../../elements/fonts";
import {
  isKerningOffWhenSpaced,
  letterSpacingPx,
  letterSpacingShift,
} from "../../elements/letterSpacing";
import { textPadding } from "../../elements/nodeConfig";
import {
  editedTextPosition,
  newTextPosition,
  type EditingBox,
} from "../../elements/textEditorBox";
import { elementPose } from "../../elements/textEditorMotion";
import type { TextElement } from "../../model/types";
import { editorStore, useEditorStore } from "../../store/editorStore";
import { selectEditingText } from "../../store/selectors";
import { pauseAnimations } from "../animationClock";
import { useMaxTextWidth } from "../elementHooks";
import { useViewStore } from "../viewStore";
import { editingBackdropColor } from "./editingBackdrop";
import { stopEditorEntrance } from "./editorEntranceStore";
import styles from "./TextEditor.module.css";
import { saveNewText } from "./saveNewText";
import { isTextEditingControlsEvent } from "./textEditingControlsEvents";
import { clearTextDraft, setTextDraft, useTextDraft } from "./textDraftStore";
import { useEditingBox } from "./useEditingBox";
import { useEditorMotion } from "./useEditorMotion";
import { useFitTextarea } from "./useFitTextarea";
import { useTextEditorPaint } from "./useTextEditorPaint";

/** El margen del textarea, con el texto movido `shift` a la derecha. */
const shiftedPadding = (padding: number, shift: number) =>
  `${padding}px ${Math.max(0, padding - shift)}px ${padding}px ${padding + shift}px`;

/**
 * Textarea para escribir un texto. Lo que se ve es un dibujo de Konva debajo
 * (`useTextEditorPaint`), con los mismos nodos que el lienzo: la fuente, el
 * color o el degradado, el contorno, la sombra y la caja salen igual que al
 * terminar. El textarea, con las letras transparentes, pone el cursor y la
 * selección; tiene la misma fuente y las mismas medidas, así que el cursor
 * cae sobre las letras del dibujo.
 *
 * Mientras se edita, el nodo se oculta y el editor no se
 * pone encima: sale horizontal, centrado y un poco arriba, y al tamaño de un
 * texto nuevo (`useEditingBox`), para leerlo aunque el texto esté girado,
 * lejos, o sea muy grande o muy pequeño; si se cambia su tamaño mientras se
 * escribe, crece o encoge con él. En el móvil no queda debajo del teclado. Al terminar, el texto vuelve a su tamaño y su centro sigue donde
 * estaba, aunque ahora sea más largo; uno recién escrito se queda donde
 * estaba el editor.
 *
 * Una capa tapa el lienzo mientras se escribe, y los GIFs y los stickers se
 * pausan (`pauseAnimations`). Se confirma al salir (tocar fuera o la capa) o
 * con Ctrl/⌘ + Enter; Escape cancela. Al salir se sigue en modo Texto, con
 * el texto seleccionado (si se dejó vacío y desaparece, sin selección).
 * Los controles del texto
 * (`TextEditingControls`: su estilo en la barra y el slider de tamaño)
 * no cuentan como fuera: se pueden usar mientras se escribe. Un texto nuevo
 * que se deja vacío se descarta sin dejar rastro.
 *
 * Al volver a editar un texto, el editor sale de donde está en el lienzo; al
 * terminar, vuelve a él (`useEditorMotion`). Mientras vuelve, el texto ya
 * está guardado y la edición no termina hasta que llega: el texto del lienzo
 * sigue oculto y el editor ya no responde.
 */
const TextEditor = ({ element }: { element: TextElement }) => {
  const view = useViewStore((state) => state.view);
  const maxWidth = useMaxTextWidth();
  // Un texto nuevo se crea vacío: ese es el único momento en que lo está
  // (al guardarlo, mientras el editor vuelve al lienzo, ya no lo está).
  const [isNewText] = useState(element.text === "");
  // Cambiar el tamaño o la fuente mientras se escribe mueve la esquina del
  // texto, pero no su centro (`editTextStyle`): con la esquina y el tamaño de
  // cuando se abrió el editor, el centro es el mismo.
  const [openingCorner] = useState({ x: element.x, y: element.y });
  // Lo escrito, aún sin guardar (`textDraftStore`): lo muestra también la
  // vista previa del panel. Mientras no se escribe nada, el texto guardado.
  const draft = useTextDraft(element.id) ?? element.text;
  const isSelected = useEditorStore(
    (state) => state.selectedElementId === element.id
  );
  const padding = textPadding(element);
  // El editor (lo que se coloca y se anima) lleva dentro el dibujo y el textarea.
  const editorRef = useRef<HTMLDivElement>(null);
  const paintRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const isFinishedRef = useRef(false);
  // Al terminar, el editor vuelve al lienzo desde donde estaba: aunque se
  // cierre el teclado y cambie la zona libre, ya no se mueve.
  const [closingBox, setClosingBox] = useState<EditingBox | null>(null);
  const isClosing = closingBox !== null;

  // El interlineado va dentro de `font`: aparte, cambiar la fuente o el
  // tamaño mientras se escribe lo devolvería a `normal` (lo hace el `font` de
  // CSS) y React no lo volvería a poner, porque no ha cambiado.
  const font = `${element.fontWeight} ${element.fontSize}px/${element.lineHeight} ${getFont(element.fontId).family}`;
  const letterSpacing = letterSpacingPx(element);
  const { contentSize, initialSize } = useFitTextarea(textareaRef, {
    draft,
    fixedWidth: element.width,
    fontSize: element.fontSize,
    font,
    letterSpacing,
    padding,
    maxWidth,
  });
  const liveBox = useEditingBox(editorRef, element, contentSize);
  const box = closingBox ?? liveBox;
  const { scale, maxHeight, ...position } = box;
  const paintMargin = useTextEditorPaint(paintRef, textareaRef, {
    element,
    text: draft,
    contentSize,
    screenScale: Math.max(scale, element.scale * view.scale),
    maxWidth,
    isClosing,
  });
  const { leaveTo } = useEditorMotion({
    editorRef,
    backdropRef,
    placement: box,
    contentWidth: contentSize.width,
    enterFrom: isNewText ? null : elementPose(element, view),
  });

  useLayoutEffect(function focusOnOpen() {
    const textarea = textareaRef.current;
    if (!textarea) return;
    // preventScroll: en el móvil, el navegador no debe desplazar la página.
    textarea.focus({ preventScroll: true });
    // El cursor va al final y no se selecciona el texto: escribir no lo borra.
    const end = textarea.value.length;
    textarea.setSelectionRange(end, end);
  }, []);

  // Lo escrito pasa al borrador con el evento `input` del navegador, no con
  // `onChange`: mientras React prepara una transición de vista (p. ej. la de
  // la barra de abajo, justo al apretar «Texto») desactiva sus eventos, y
  // las teclas de ese momento no llegarían al borrador.
  useLayoutEffect(
    function copyTypingToDraft() {
      const textarea = textareaRef.current;
      if (!textarea) return;
      const copyToDraft = () => {
        setTextDraft(element.id, textarea.value);
        // Si estaba entrando con su animación, lo que se escribe no se vería.
        stopEditorEntrance();
      };
      textarea.addEventListener("input", copyToDraft);
      return () => textarea.removeEventListener("input", copyToDraft);
    },
    [element.id]
  );

  // Pintar stickers y GIFs ralentiza la escritura: se pausan mientras el
  // editor está abierto (también mientras vuelve al lienzo).
  useEffect(function pauseAnimationsWhileTyping() {
    return pauseAnimations();
  }, []);

  useLayoutEffect(
    function keepCaretInView() {
      const textarea = textareaRef.current;
      if (!textarea || maxHeight === undefined) return;
      // Con el texto desplazándose dentro del editor, la línea donde se
      // escribe (al final) tiene que verse, también al abrirse el teclado.
      if (textarea.selectionEnd === textarea.value.length) {
        textarea.scrollTop = textarea.scrollHeight;
      }
    },
    [maxHeight, draft]
  );

  const finish = (save: boolean) => {
    if (isFinishedRef.current) return;
    isFinishedRef.current = true;
    const { mode, editElement, removeElement, discardNewText, setMode } =
      editorStore.getState();
    const text = save ? draft : element.text;
    // Desde aquí el editor muestra el texto guardado (o el de antes, si se
    // cancela), y la vista previa también.
    clearTextDraft();
    if (!text.trim()) {
      // Vacío: un texto nuevo desaparece; uno que ya existía se elimina
      // (se puede deshacer). Sin transición: no queda nada a lo que volver.
      // Al quitarlo, el store termina también su edición.
      if (isNewText) discardNewText(element.id);
      else removeElement(element.id);
      // Sin selección, el store pasa de Texto a Dibujar; al salir de escribir
      // se sigue en el modo de antes: Texto, o Dibujar si ya se había quitado
      // la selección (p. ej. con Escape desde un control).
      setMode(mode);
      return;
    }
    if (isNewText) {
      saveNewText(element, text, savedTextPosition());
    } else if (text !== element.text) {
      // La posición va en el mismo cambio: no añade un paso al historial.
      editElement(element.id, { text, ...savedTextPosition() });
    }
    returnToCanvas();
  };

  /**
   * Dónde queda el texto al guardarlo: uno nuevo, donde estaba el editor (no
   * donde se creó); uno que ya existía, con su centro donde estaba aunque
   * ahora sea más largo o más corto.
   */
  const savedTextPosition = () =>
    isNewText
      ? newTextPosition(position, contentSize.width, element.scale, view)
      : editedTextPosition(
          { ...element, ...openingCorner },
          initialSize ?? contentSize,
          contentSize
        );

  // Con el foco en un control, Ctrl + Z puede deshacer hasta antes de crear el
  // texto, y el editor se cierra sin terminar: lo escrito se guarda en lo que
  // se puede rehacer, para que rehacer no traiga una caja vacía.
  const keepTextForRedo = useEffectEvent(() => {
    if (!isNewText || isFinishedRef.current || !draft.trim()) return;
    saveNewText(element, draft, savedTextPosition());
  });

  useEffect(function clearDraftOnClose() {
    return () => {
      keepTextForRedo();
      clearTextDraft();
    };
  }, []);

  /** Vuelve al texto (ya guardado) en el lienzo y, al llegar, termina la edición. */
  const returnToCanvas = () => {
    const saved = selectEditingText(editorStore.getState()) ?? element;
    setClosingBox(box);
    leaveTo(elementPose(saved, view), () => {
      // Si mientras tanto se empezó a editar otro texto, esa edición sigue.
      const { editingTextId, stopTextEditing } = editorStore.getState();
      if (editingTextId === element.id) stopTextEditing();
    });
  };

  /** El evento viene del editor o de los controles del texto (o de lo que abren). */
  const isFromEditing = (event: Event) =>
    event.target === textareaRef.current || isTextEditingControlsEvent(event);

  // El foco pasa a otro elemento: si no es de la edición, termina. (Si no va
  // a ninguno, termina `onBlur`.)
  const onFocusIn = useEffectEvent((event: FocusEvent) => {
    if (!isFromEditing(event)) finish(true);
  });

  // Tocar fuera con el foco en un control (p. ej. después de mover el
  // slider) también termina. Con el foco en el editor decide su `onBlur`:
  // así la capa puede dejarlo abierto en un doble clic.
  const onPointerDown = useEffectEvent((event: PointerEvent) => {
    if (document.activeElement === textareaRef.current) return;
    if (!isFromEditing(event)) finish(true);
  });

  useEffect(function finishOnLeaving() {
    // En la fase de burbuja: los controles ya marcaron el evento (React).
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  // Escape con el foco en un control quita la selección: el texto se
  // confirma, como al tocar fuera.
  const finishIfDeselected = useEffectEvent(() => {
    if (!isSelected) finish(true);
  });
  useEffect(
    function finishWhenDeselected() {
      finishIfDeselected();
    },
    [isSelected]
  );

  // Tocar la capa confirma el texto (el textarea pierde el foco al apretar),
  // que sigue seleccionado: se queda en modo Texto, listo para moverlo. Salvo
  // el segundo clic de un doble clic: sobre un texto ya seleccionado, el
  // primero abre el editor y el segundo cae aquí; evitar que se pierda el
  // foco lo deja abierto.
  const onBackdropMouseDown = (event: MouseEvent) => {
    if (event.detail >= 2) event.preventDefault();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      finish(false);
    } else if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      finish(true);
    }
  };

  return (
    <>
      <div
        ref={backdropRef}
        className={styles.backdrop}
        data-closing={isClosing || undefined}
        style={{ backgroundColor: editingBackdropColor(element) }}
        onMouseDown={onBackdropMouseDown}
      />
      <div
        ref={editorRef}
        className={styles.editor}
        data-closing={isClosing || undefined}
        style={position}
      >
        <div
          className={styles.paintArea}
          // Si el texto se desplaza dentro del editor, lo que queda fuera no se ve.
          data-scrolls={maxHeight !== undefined || undefined}
          aria-hidden
        >
          <div
            ref={paintRef}
            className={styles.paint}
            style={{ left: -paintMargin, top: -paintMargin }}
          />
        </div>
        <textarea
          ref={textareaRef}
          className={styles.text}
          aria-label="Texto"
          // No controlado: lo escrito lo guarda el navegador y se copia al
          // borrador (`copyTypingToDraft`). Controlado, React lo devolvería al
          // último valor que pintó si no le ha llegado una tecla.
          defaultValue={element.text}
          readOnly={isClosing}
          wrap={element.width === null ? "off" : "soft"}
          data-no-kerning={
            (letterSpacing !== 0 && isKerningOffWhenSpaced()) || undefined
          }
          spellCheck={false}
          style={{
            maxHeight,
            // Solo si no cabe: el resto se desplaza dentro del editor.
            overflowY: maxHeight === undefined ? undefined : "auto",
            width: element.width ?? undefined,
            padding: shiftedPadding(padding, letterSpacingShift(letterSpacing)),
            font,
            letterSpacing: `${letterSpacing}px`,
            textAlign: element.align,
            // El borde sigue las esquinas de la caja de fondo.
            ...(element.background.isEnabled && {
              borderRadius: element.fontSize * element.background.radius,
            }),
            // Se quita el escalado del borde: siempre 1 px en pantalla.
            outlineWidth: `${1 / scale}px`,
          }}
          // Sin un elemento que reciba el foco (se toca algo que no lo admite,
          // o se cambia de ventana), termina; si lo hay, decide `onFocusIn`.
          onBlur={(event) => {
            if (event.relatedTarget === null) finish(true);
          }}
          onKeyDown={onKeyDown}
          // Para poner el cursor hay que ver las letras: si el texto estaba
          // entrando con su animación, aparece entero.
          onPointerDown={stopEditorEntrance}
        />
      </div>
    </>
  );
};

export default TextEditor;
