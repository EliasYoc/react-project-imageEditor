import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createStroke } from "../../editor/model/factories";
import {
  createInitialState,
  editorStore,
} from "../../editor/store/editorStore";
import { Toaster, toastStore } from "../../components/ui/Toast";
import { TooltipProvider } from "../../components/ui/Tooltip";
import { createFakeVideoSource, mockObjectUrls } from "../../test/video";
import HomeScreen from "./components/HomeScreen";
import { VideoOpenError } from "./utils/openVideoFile";

const openImageFile = vi.hoisted(() => vi.fn());
vi.mock("./utils/openImageFile", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./utils/openImageFile")>()),
  openImageFile,
}));

const openVideoFile = vi.hoisted(() => vi.fn());
vi.mock("./utils/openVideoFile", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./utils/openVideoFile")>()),
  openVideoFile,
}));

const site = vi.hoisted(() => ({ kofiUrl: null as string | null }));
vi.mock("../../lib/site", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../lib/site")>()),
  get KOFI_URL() {
    return site.kofiUrl;
  },
}));

const state = () => editorStore.getState();

const photoFrom = (name: string) => ({
  source: document.createElement("canvas"),
  preview: document.createElement("canvas"),
  mimeType: "image/png",
  fileName: name,
  file: null,
  video: null,
  size: { width: 640, height: 480 },
});

const addStroke = () =>
  state().addStroke({
    ...createStroke({
      brush: "pen",
      settings: { size: 10, opacity: 1, stabilizer: 0 },
      color: { r: 0, g: 0, b: 0, a: 1 },
    }),
    points: [{ x: 0, y: 0, pressure: 0.5 }],
  });

const image = new File(["x"], "playa.png", { type: "image/png" });
const clip = new File(["x"], "fiesta.mp4", { type: "video/mp4" });

const videoFrom = (name: string) => ({
  source: null,
  preview: null,
  mimeType: null,
  fileName: name,
  file: null,
  video: createFakeVideoSource(),
  size: { width: 1280, height: 720 },
});

/** Elige un archivo en el selector (oculto) que abre "Agregar video". */
const chooseVideo = (file: File) => {
  const input = document.querySelector<HTMLInputElement>(
    'input[accept="video/*"]'
  );
  if (!input) throw new Error("No está el selector de video");
  fireEvent.change(input, { target: { files: [file] } });
};

beforeEach(() => {
  mockObjectUrls();
  editorStore.setState(createInitialState());
  toastStore.setState({ toasts: [] });
  openVideoFile.mockReset();
  openVideoFile.mockImplementation(async (file: File) =>
    videoFrom(file.name.replace(/\..*$/, ""))
  );
  openImageFile.mockReset();
  openImageFile.mockImplementation(async (file: File) =>
    photoFrom(file.name.replace(/\..*$/, ""))
  );
});

describe("pantalla de inicio", () => {
  it("sin documento: no ofrece seguir y un tamaño crea el lienzo y abre el editor", async () => {
    const user = userEvent.setup();
    render(<HomeScreen />, { wrapper: TooltipProvider });
    expect(
      screen.queryByRole("button", { name: /Seguir editando/ })
    ).toBeNull();

    await user.click(
      screen.getByRole("button", { name: "Historia, 1080 × 1920 píxeles" })
    );
    expect(state().canvasSize).toEqual({ width: 1080, height: 1920 });
    expect(state().mode).toBe("draw");
  });

  it("el aviso junto a la descripción explica que exportar video puede fallar", async () => {
    const user = userEvent.setup();
    render(<HomeScreen />, { wrapper: TooltipProvider });
    await user.click(
      screen.getByRole("button", { name: "Aviso sobre exportar video" })
    );
    expect(
      (await screen.findAllByText(/no se puede exportar como video/))[0]
    ).toBeInTheDocument();
  });

  it("hay una sección por red social y sus lienzos abren el tamaño de la red", async () => {
    const user = userEvent.setup();
    render(<HomeScreen />, { wrapper: TooltipProvider });
    for (const network of ["Instagram", "Facebook", "WhatsApp", "Telegram"]) {
      expect(screen.getByRole("region", { name: network })).toBeInTheDocument();
    }

    await user.click(
      screen.getByRole("button", {
        name: "Vertical de Instagram, 1080 × 1350 píxeles",
      })
    );
    expect(state().canvasSize).toEqual({ width: 1080, height: 1350 });
    expect(state().mode).toBe("draw");
  });

  it("con documento: seguir editando vuelve al editor sin tocar nada", async () => {
    const user = userEvent.setup();
    addStroke();
    render(<HomeScreen />, { wrapper: TooltipProvider });
    await user.click(screen.getByRole("button", { name: /Seguir editando/ }));
    expect(state().mode).toBe("draw");
    expect(state().log).toHaveLength(1);
  });

  it("con documento: empezar otro pide confirmación; se puede cerrar, seguir editando o descartar", async () => {
    const user = userEvent.setup();
    addStroke();
    render(<HomeScreen />, { wrapper: TooltipProvider });
    const openOther = () =>
      user.click(
        screen.getByRole("button", {
          name: "Publicación de Instagram, 1080 × 1080 píxeles",
        })
      );
    await openOther();
    const dialog = screen.getByRole("alertdialog", {
      name: "Tienes un dibujo pendiente",
    });
    expect(dialog).toHaveAccessibleDescription(
      "¿Quieres seguir con él? Si abres otra cosa, se borrará y no podrás recuperarlo."
    );
    // Escape lo cierra sin hacer nada.
    await user.keyboard("{Escape}");
    expect(dialog).not.toBeInTheDocument();
    expect(state().log).toHaveLength(1);
    expect(state().mode).toBe("home");

    await openOther();
    await user.click(screen.getByRole("button", { name: "Seguir editando" }));
    expect(state().log).toHaveLength(1);
    expect(state().mode).toBe("draw");

    act(() => state().setMode("home"));
    await openOther();
    await user.click(screen.getByRole("button", { name: "Descartar y abrir" }));
    expect(state().log).toHaveLength(0);
    expect(state().canvasSize).toEqual({ width: 1080, height: 1080 });
  });

  it("con un dibujo guardado de otra visita: seguir editando lo abre, y empezar otro también pregunta", async () => {
    const user = userEvent.setup();
    const onOpenSavedDrawing = vi.fn();
    render(
      <HomeScreen hasSavedDrawing onOpenSavedDrawing={onOpenSavedDrawing} />,
      { wrapper: TooltipProvider }
    );
    await user.click(screen.getByRole("button", { name: "Seguir editando" }));
    expect(onOpenSavedDrawing).toHaveBeenCalledOnce();

    await user.click(screen.getByRole("button", { name: "Abrir una foto" }));
    const dialog = screen.getByRole("alertdialog", {
      name: "Tienes un dibujo pendiente",
    });
    await user.click(
      within(dialog).getByRole("button", { name: "Seguir editando" })
    );
    expect(onOpenSavedDrawing).toHaveBeenCalledTimes(2);
  });

  it("soltar una imagen sobre la ventana la abre (y avisa mientras se arrastra)", async () => {
    render(<HomeScreen />, { wrapper: TooltipProvider });
    const dataTransfer = { types: ["Files"], files: [image] };
    fireEvent.dragEnter(window, { dataTransfer });
    expect(
      await screen.findByText("Suelta la imagen para abrirla")
    ).toBeInTheDocument();

    fireEvent.drop(window, { dataTransfer });
    await waitFor(() => expect(state().mode).toBe("draw"));
    expect(openImageFile).toHaveBeenCalledWith(image);
    expect(state().photo.fileName).toBe("playa");
    expect(screen.queryByText("Suelta la imagen para abrirla")).toBeNull();
  });

  it("pegar una imagen la abre; soltar algo que no es una imagen no hace nada", async () => {
    render(<HomeScreen />, { wrapper: TooltipProvider });
    fireEvent.drop(window, {
      dataTransfer: {
        types: ["Files"],
        files: [new File(["x"], "nota.txt", { type: "text/plain" })],
      },
    });
    expect(openImageFile).not.toHaveBeenCalled();

    fireEvent.paste(window, { clipboardData: { files: [image] } });
    await waitFor(() => expect(state().mode).toBe("draw"));
    expect(openImageFile).toHaveBeenCalledWith(image);
  });

  it("soltar una imagen con un documento abierto también pide confirmación", async () => {
    const user = userEvent.setup();
    addStroke();
    render(<HomeScreen />, { wrapper: TooltipProvider });
    fireEvent.drop(window, {
      dataTransfer: { types: ["Files"], files: [image] },
    });
    expect(openImageFile).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Descartar y abrir" }));
    await waitFor(() => expect(openImageFile).toHaveBeenCalledWith(image));
  });

  it("Agregar video abre el video elegido como fondo del documento", async () => {
    render(<HomeScreen />, { wrapper: TooltipProvider });
    expect(
      screen.getByRole("button", { name: "Agregar video" })
    ).toBeInTheDocument();

    chooseVideo(clip);
    await waitFor(() => expect(state().mode).toBe("player"));
    expect(openVideoFile).toHaveBeenCalledWith(clip);
    expect(openImageFile).not.toHaveBeenCalled();
    expect(state().photo.fileName).toBe("fiesta");
    expect(state().photo.video).not.toBeNull();
    expect(state().canvasSize).toEqual({ width: 1280, height: 720 });
    expect(state().status).toBe("idle");
  });

  it("debajo de Agregar video dice cuánto puede durar el video", async () => {
    render(<HomeScreen />, { wrapper: TooltipProvider });
    // jsdom no deja escribir en el disco: el video exportado iría en memoria.
    await screen.findByText("En este equipo, videos de hasta 2 minutos.");
    expect(
      screen.getByRole("button", { name: "Agregar video" })
    ).toHaveAccessibleDescription(
      "En este equipo, videos de hasta 2 minutos. En ordenador se permiten hasta 20 minutos y en móvil hasta 10. Algunos navegadores solo permiten 2."
    );
  });

  it("si el video no se puede abrir, avisa del motivo y se queda en el inicio", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    openVideoFile.mockRejectedValueOnce(
      new VideoOpenError("El video dura más de 2 minutos")
    );
    render(
      <>
        <HomeScreen />
        <Toaster />
      </>,
      { wrapper: TooltipProvider }
    );
    chooseVideo(clip);
    expect(
      await screen.findByText("El video dura más de 2 minutos")
    ).toBeInTheDocument();
    expect(state().mode).toBe("home");
    expect(state().photo.video).toBeNull();
    expect(state().status).toBe("idle");
  });

  it("con un documento abierto, Agregar video pide confirmación antes de elegir el archivo", async () => {
    const user = userEvent.setup();
    addStroke();
    render(<HomeScreen />, { wrapper: TooltipProvider });
    await user.click(screen.getByRole("button", { name: "Agregar video" }));
    expect(
      screen.getByRole("alertdialog", { name: "Tienes un dibujo pendiente" })
    ).toBeInTheDocument();
    expect(state().log).toHaveLength(1);
  });

  it("el botón del café solo sale con la dirección de Ko-fi, y la abre en otra pestaña", () => {
    const { unmount } = render(<HomeScreen />, { wrapper: TooltipProvider });
    expect(screen.queryByText("¿Me regalas un café?")).not.toBeInTheDocument();
    unmount();

    site.kofiUrl = "https://ko-fi.com/prueba";
    render(<HomeScreen />, { wrapper: TooltipProvider });
    site.kofiUrl = null;
    const link = screen.getByRole("link", { name: "¿Me regalas un café?" });
    expect(link).toHaveAttribute("href", "https://ko-fi.com/prueba");
    expect(link).toHaveAttribute("target", "_blank");
  });
});
