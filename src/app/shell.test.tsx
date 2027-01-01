import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Toaster, toastStore } from "../components/ui/Toast";
import { TooltipProvider } from "../components/ui/Tooltip";
import { createStroke } from "../editor/model/factories";
import { createInitialState, editorStore } from "../editor/store/editorStore";
import { saveStatusStore } from "../features/autosave/stores/saveStatusStore";
import { BackdropButton } from "../features/backdrop";
import { ModeSwitcher, SizeSlider } from "../features/drawing";
import { EditorHeader } from "../features/editor-header";
import { defaultExportName } from "../features/export";
import { ShortcutsDialog, useKeyboardShortcuts } from "../features/shortcuts";
import { mockMediaQueries } from "../test/media";
import { createFakeVideoSource, mockObjectUrls } from "../test/video";
import { uiStore } from "./uiStore";

const exportImage = vi.hoisted(() =>
  vi.fn().mockResolvedValue({ result: "downloaded", fileName: "dibujo.png" })
);
vi.mock("../features/export/utils/exportImage", () => ({ exportImage }));

const site = vi.hoisted(() => ({ kofiUrl: null as string | null }));
vi.mock("../lib/site", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/site")>()),
  get KOFI_URL() {
    return site.kofiUrl;
  },
}));

const state = () => editorStore.getState();

const addStroke = () =>
  state().addStroke({
    ...createStroke({
      brush: "pen",
      settings: { size: 10, opacity: 1, stabilizer: 0 },
      color: { r: 0, g: 0, b: 0, a: 1 },
    }),
    points: [{ x: 0, y: 0, pressure: 0.5 }],
  });

const renderHeader = () =>
  render(
    <TooltipProvider>
      <EditorHeader />
      <Toaster />
    </TooltipProvider>
  );

beforeEach(() => {
  mockObjectUrls();
  editorStore.setState({ ...createInitialState(), mode: "draw" });
  toastStore.setState({ toasts: [] });
  exportImage.mockClear();
});

// Exportar y Volver al inicio están en el menú ⋮ (Más opciones).
const openMenuItem = async (
  user: ReturnType<typeof userEvent.setup>,
  name: string
) => {
  screen.getByRole("button", { name: "Más opciones" }).focus();
  await user.keyboard("{Enter}");
  await user.click(screen.getByRole("menuitem", { name }));
};

describe("el café del menú ⋮", () => {
  it("abre Ko-fi en otra pestaña y el dibujo sigue abierto", async () => {
    const user = userEvent.setup();
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    site.kofiUrl = "https://ko-fi.com/prueba";
    addStroke();
    renderHeader();
    await openMenuItem(user, "¿Me regalas un café?");
    site.kofiUrl = null;
    expect(open).toHaveBeenCalledWith(
      "https://ko-fi.com/prueba",
      "_blank",
      "noopener,noreferrer"
    );
    expect(state()).toMatchObject({ mode: "draw" });
    expect(state().log).toHaveLength(1);
    open.mockRestore();
  });
});

describe("sin espacio para guardar", () => {
  it("el botón ⋮ lo dice y el menú lo explica; al guardarse, se quita sin cerrar el menú", async () => {
    const user = userEvent.setup();
    saveStatusStore.setState({ isOutOfSpace: true });
    renderHeader();
    screen
      .getByRole("button", { name: "Más opciones. No hay espacio suficiente" })
      .focus();
    await user.keyboard("{Enter}");
    const menu = screen.getByRole("menu");
    expect(menu).toHaveAccessibleDescription(/^No hay espacio suficiente/);
    await user.keyboard("{ArrowDown}");
    const focused = document.activeElement;
    expect(focused).toHaveAttribute("role", "menuitem");

    act(() => saveStatusStore.setState({ isOutOfSpace: false }));
    expect(menu).not.toHaveAccessibleDescription();
    expect(focused).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(
      screen.getByRole("button", { name: "Más opciones" })
    ).toBeInTheDocument();
  });
});

const exportWithEnter = async () => {
  const user = userEvent.setup();
  renderHeader();
  await openMenuItem(user, "Exportar");
  await user.keyboard("{Enter}");
};

describe("avisos", () => {
  it("al descargar avisa con el nombre del archivo", async () => {
    await exportWithEnter();
    expect(
      await screen.findByText("Imagen descargada: dibujo.png")
    ).toBeInTheDocument();
  });

  it("con la hoja de compartir del móvil no avisa (el sistema ya responde)", async () => {
    exportImage.mockResolvedValueOnce({
      result: "shared",
      fileName: "dibujo.png",
    });
    await exportWithEnter();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(toastStore.getState().toasts).toHaveLength(0);
  });

  it("si falla la exportación, avisa del error", async () => {
    exportImage.mockRejectedValueOnce(new Error("sin memoria"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await exportWithEnter();
    expect(
      await screen.findByText("No se pudo exportar la imagen")
    ).toBeInTheDocument();
    expect(toastStore.getState().toasts[0].kind).toBe("error");
  });

  it("un aviso se quita de la cola al cerrarse", () => {
    toastStore.getState().show("success", "Hola");
    const [{ id }] = toastStore.getState().toasts;
    toastStore.getState().dismiss(id);
    expect(toastStore.getState().toasts).toHaveLength(0);
  });
});

describe("cabecera", () => {
  it("Fondo, junto a Texto, abre su panel sin cambiar de modo", async () => {
    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <ModeSwitcher trailing={<BackdropButton />} />
      </TooltipProvider>
    );
    await user.click(screen.getByRole("button", { name: "Fondo" }));
    expect(screen.getByRole("dialog", { name: "Fondo" })).toBeInTheDocument();
    expect(state().mode).toBe("draw");
  });

  it("«Reproductor» solo sale con un video", () => {
    render(<ModeSwitcher />, { wrapper: TooltipProvider });
    const names = () =>
      screen.getAllByRole("radio").map((radio) => radio.textContent);
    expect(names()).toEqual(["Dibujar", "Texto"]);

    const video = createFakeVideoSource();
    act(() =>
      editorStore.setState({
        photo: { ...state().photo, video },
        mode: "player",
      })
    );
    expect(names()).toEqual(["Reproductor", "Dibujar", "Texto"]);
    expect(screen.getByRole("radio", { name: "Reproductor" })).toBeChecked();
  });

  it("borrar el dibujo pide confirmación (y se puede deshacer)", async () => {
    const user = userEvent.setup();
    addStroke();
    renderHeader();
    screen.getByRole("button", { name: "Más opciones" }).focus();
    await user.keyboard("{Enter}");
    await user.click(
      screen.getByRole("menuitem", { name: "Borrar el dibujo" })
    );

    const confirm = screen.getByRole("alertdialog", {
      name: "¿Borrar el dibujo?",
    });
    expect(confirm).toHaveAccessibleDescription(
      "Se borrarán los trazos, los textos y todo lo que hayas insertado. Podrás recuperarlo con Deshacer."
    );
    await user.click(within(confirm).getByRole("button", { name: "Borrar" }));
    expect(state().log).toHaveLength(0);
    state().undo();
    expect(state().log).toHaveLength(1);
  });

  it("borrar todo definitivamente pide confirmación, quita el color y no se puede deshacer", async () => {
    const user = userEvent.setup();
    addStroke();
    state().setBackdrop({
      fill: { kind: "color", color: { r: 0, g: 0, b: 255, a: 1 } },
      opacity: 1,
      blend: "source-over",
    });
    renderHeader();
    screen.getByRole("button", { name: "Más opciones" }).focus();
    await user.keyboard("{Enter}");
    await user.click(
      screen.getByRole("menuitem", { name: "Borrar todo definitivamente" })
    );

    const confirm = screen.getByRole("alertdialog", {
      name: "¿Borrar todo definitivamente?",
    });
    expect(confirm).toHaveAccessibleDescription(
      "Se borrará toda la edición, también el fondo de color y el audio. No podrás recuperar nada."
    );
    await user.click(
      within(confirm).getByRole("button", { name: "Borrar todo" })
    );
    expect(state().log).toHaveLength(0);
    expect(state().backdrop.fill).toBeNull();
    state().undo();
    expect(state().log).toHaveLength(0);
    expect(state().backdrop.fill).toBeNull();
  });

  it("con una foto, borrar todo definitivamente dice que la foto se queda", async () => {
    const user = userEvent.setup();
    editorStore.setState({
      photo: { ...state().photo, source: document.createElement("canvas") },
    });
    addStroke();
    renderHeader();
    await openMenuItem(user, "Borrar todo definitivamente");
    expect(screen.getByRole("alertdialog")).toHaveAccessibleDescription(
      /No podrás recuperar nada\. La foto se queda\.$/
    );
  });

  it("borrar todo definitivamente está deshabilitado si no hay nada que borrar", async () => {
    const user = userEvent.setup();
    renderHeader();
    screen.getByRole("button", { name: "Más opciones" }).focus();
    await user.keyboard("{Enter}");
    expect(
      screen.getByRole("menuitem", { name: "Borrar todo definitivamente" })
    ).toHaveAttribute("aria-disabled", "true");
  });

  it("volver al inicio desde el menú conserva el dibujo", async () => {
    const user = userEvent.setup();
    addStroke();
    renderHeader();
    await openMenuItem(user, "Volver al inicio");
    expect(state().mode).toBe("home");
    expect(state().log).toHaveLength(1);
  });

  it("mientras exporta, la opción Exportar está deshabilitada", async () => {
    const user = userEvent.setup();
    editorStore.setState({ status: "exporting" });
    renderHeader();
    screen.getByRole("button", { name: "Más opciones" }).focus();
    await user.keyboard("{Enter}");
    expect(
      screen.getByRole("menuitem", { name: "Exportando…" })
    ).toHaveAttribute("aria-disabled", "true");
  });

  it("sin dibujo, la opción de borrar está deshabilitada", async () => {
    const user = userEvent.setup();
    renderHeader();
    screen.getByRole("button", { name: "Más opciones" }).focus();
    await user.keyboard("{Enter}");
    expect(
      screen.getByRole("menuitem", { name: "Borrar el dibujo" })
    ).toHaveAttribute("aria-disabled", "true");
  });

  it("exportar propone un nombre y exporta con Enter", async () => {
    const user = userEvent.setup();
    renderHeader();
    await openMenuItem(user, "Exportar");

    const dialog = screen.getByRole("dialog", { name: "Exportar imagen" });
    const input = within(dialog).getByLabelText("Nombre del archivo");
    expect(input).toHaveValue(
      defaultExportName({ hasPhoto: false, fileName: null })
    );
    expect(dialog).toHaveTextContent(".png");

    await user.clear(input);
    await user.type(input, "mi-dibujo{Enter}");
    expect(exportImage).toHaveBeenCalledWith({ fileName: "mi-dibujo" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("el nombre sugerido usa la fecha local", () => {
    const night = new Date(2026, 0, 5, 23, 30);
    expect(defaultExportName({ hasPhoto: false, fileName: null }, night)).toBe(
      "dibujo-2026-01-05"
    );
    expect(defaultExportName({ hasPhoto: true, fileName: null }, night)).toBe(
      "foto-editada-2026-01-05"
    );
  });

  it("con una foto abierta desde un archivo, sugiere su nombre + -editada", async () => {
    const user = userEvent.setup();
    state().loadPhoto({
      source: document.createElement("canvas"),
      preview: null,
      mimeType: "image/jpeg",
      fileName: "playa",
      file: null,
      video: null,
      size: { width: 10, height: 10 },
    });
    renderHeader();
    await openMenuItem(user, "Exportar");
    const dialog = screen.getByRole("dialog", { name: "Exportar imagen" });
    expect(within(dialog).getByLabelText("Nombre del archivo")).toHaveValue(
      "playa-editada"
    );
    expect(dialog).toHaveTextContent(".jpg");
  });
});

describe("atajos globales", () => {
  const Shell = () => {
    useKeyboardShortcuts();
    return (
      <TooltipProvider>
        <EditorHeader />
        <ShortcutsDialog />
      </TooltipProvider>
    );
  };

  beforeEach(() => uiStore.setState({ dialog: null }));

  it("Ctrl/⌘ + Z deshace el dibujo o, en Reproductor, los cambios del video", () => {
    mockObjectUrls();
    state().loadPhoto({
      ...state().photo,
      video: createFakeVideoSource({ duration: 10 }),
      size: { width: 640, height: 360 },
    });
    state().setMode("player");
    addStroke();
    state().setVideoClip({ start: 2, length: 5, volume: 1 });
    render(<Shell />);

    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(state().videoClip).toBeNull();
    expect(state().log).toHaveLength(1);
    fireEvent.keyDown(window, { key: "y", ctrlKey: true });
    expect(state().videoClip?.start).toBe(2);

    act(() => state().setMode("draw"));
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(state().log).toHaveLength(0);
    expect(state().videoClip?.start).toBe(2);
  });

  it("Ctrl/⌘ + Z dentro del panel Fondo deshace el fondo, también en Reproductor", () => {
    mockObjectUrls();
    state().loadPhoto({
      ...state().photo,
      video: createFakeVideoSource({ duration: 10 }),
      size: { width: 640, height: 360 },
    });
    state().setMode("player");
    state().setVideoClip({ start: 2, length: 5, volume: 1 });
    render(
      <TooltipProvider>
        <Shell />
        <BackdropButton />
      </TooltipProvider>
    );
    fireEvent.click(screen.getByRole("button", { name: "Fondo" }));
    act(() => state().setBackdrop({ ...state().backdrop, opacity: 0.5 }));

    fireEvent.keyDown(screen.getByRole("dialog", { name: "Fondo" }), {
      key: "z",
      ctrlKey: true,
    });
    expect(state().backdrop.opacity).not.toBe(0.5);
    expect(state().videoClip?.start).toBe(2);
  });

  it("Ctrl/⌘ + S abre el diálogo de exportar", () => {
    render(<Shell />);
    fireEvent.keyDown(document.body, { key: "s", ctrlKey: true });
    expect(
      screen.getByRole("dialog", { name: "Exportar imagen" })
    ).toBeInTheDocument();
  });

  it("? abre la lista de atajos (y Escape la cierra)", async () => {
    const user = userEvent.setup();
    render(<Shell />);
    fireEvent.keyDown(document.body, { key: "?", shiftKey: true });
    const dialog = screen.getByRole("dialog", { name: "Atajos de teclado" });
    expect(within(dialog).getByText("Exportar")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("la lista incluye los atajos del video solo con un video abierto", () => {
    const { unmount } = render(<Shell />);
    fireEvent.keyDown(document.body, { key: "?", shiftKey: true });
    expect(screen.queryByText("Reproducir / pausar")).toBeNull();
    unmount();

    uiStore.setState({ dialog: null });
    editorStore.setState({
      photo: {
        source: null,
        preview: null,
        mimeType: null,
        fileName: "clip",
        file: null,
        video: createFakeVideoSource(),
      },
    });
    render(<Shell />);
    fireEvent.keyDown(document.body, { key: "?", shiftKey: true });
    const group = screen.getByRole("region", { name: "Video" });
    expect(within(group).getByText("Reproducir / pausar")).toBeInTheDocument();
    expect(within(group).getByText("K")).toBeInTheDocument();
    expect(within(group).getByText("Soltar la barra")).toBeInTheDocument();
    expect(within(group).getByText("Esc")).toBeInTheDocument();
  });

  it("la opción del menú solo aparece con teclado y ratón", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Shell />);
    screen.getByRole("button", { name: "Más opciones" }).focus();
    await user.keyboard("{Enter}");
    expect(
      screen.queryByRole("menuitem", { name: "Atajos de teclado" })
    ).toBeNull();
    await user.keyboard("{Escape}");
    unmount();

    mockMediaQueries((query) => query.includes("hover"));
    render(<Shell />);
    screen.getByRole("button", { name: "Más opciones" }).focus();
    await user.keyboard("{Enter}");
    await user.click(
      screen.getByRole("menuitem", { name: "Atajos de teclado" })
    );
    expect(
      screen.getByRole("dialog", { name: "Atajos de teclado" })
    ).toBeInTheDocument();
    mockMediaQueries(() => false);
  });
});

describe("slider de tamaño", () => {
  it("es uno solo (el del pincel) y se mueve con el teclado", async () => {
    const user = userEvent.setup();
    render(<SizeSlider />);
    expect(screen.getAllByRole("slider")).toHaveLength(1);
    const size = screen.getByRole("slider", { name: "Tamaño del pincel" });
    expect(size).toHaveAttribute(
      "aria-valuetext",
      `${state().brush.settings.pen.size} px`
    );
    const before = state().brush.settings.pen.size;
    size.focus();
    await user.keyboard("{PageUp}");
    expect(state().brush.settings.pen.size).toBeGreaterThan(before);
  });

  it("en modo Texto, el tamaño de letra del texto seleccionado", () => {
    editorStore.setState({ mode: "text" });
    const { rerender } = render(<SizeSlider />);
    expect(screen.queryByRole("slider")).toBeNull();
    state().addText({ x: 0, y: 0 }, 100);
    rerender(<SizeSlider />);
    expect(
      screen.getByRole("slider", { name: "Tamaño del texto" })
    ).toHaveAttribute("aria-valuetext", "100 px");
  });
});

describe("atajos con un panel abierto", () => {
  const Shortcuts = () => {
    useKeyboardShortcuts();
    return (
      <div role="dialog" aria-label="Estilo del texto">
        <button type="button">Dentro</button>
      </div>
    );
  };

  it("Supr dentro de un panel no borra el texto seleccionado", () => {
    editorStore.setState({ mode: "text" });
    state().addText({ x: 0, y: 0 }, 100);
    render(<Shortcuts />);
    const inside = screen.getByRole("button", { name: "Dentro" });
    fireEvent.keyDown(inside, { key: "Delete" });
    expect(state().log).toHaveLength(1);

    fireEvent.keyDown(document.body, { key: "Delete" });
    expect(state().log).toHaveLength(0);
  });

  it("una tecla que ya usó un componente no dispara el atajo", () => {
    render(<Shortcuts />);
    const event = new KeyboardEvent("keydown", { key: "e", cancelable: true });
    event.preventDefault();
    window.dispatchEvent(event);
    expect(state().brush.presetId).toBe("pen");
  });
});
