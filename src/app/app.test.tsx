import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SITE_NAME } from "../lib/site";

// El editor de verdad necesita Konva y un canvas real: aquí basta con saber
// cuándo se monta y si está abierto.
vi.mock("./EditorShell", () => ({
  default: ({ isOpen }: { isOpen: boolean }) => (
    <div data-testid="editor">{isOpen ? "abierto" : "oculto"}</div>
  ),
}));

/**
 * App y el store recién cargados (vi.resetModules): cada test empieza sin el
 * editor en caché y usa la misma instancia del store que la App.
 */
const loadApp = async () => ({
  App: (await import("./App")).default,
  editorStore: (await import("../editor/store/editorStore")).editorStore,
});

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
});

afterEach(() => vi.useRealTimers());

describe("carga del editor bajo demanda", () => {
  // El primer test del archivo transforma la App y todo lo que importa. Con la
  // caché de Vitest vacía (p. ej. después de tocar vite.config.js) y el resto de
  // tests a la vez, a veces pasa de los 5 s por defecto; con caché tarda ~2 s.
  // Cuando se pasaba del tiempo, los dos siguientes fallaban también: no
  // encontraban el aviso de carga.
  const COLD_IMPORT_TIMEOUT_MS = 20_000;

  it(
    "el inicio se pinta sin el editor, que se precarga después en segundo plano",
    async () => {
      const { App } = await loadApp();
      render(<App />);
      expect(
        screen.getByRole("heading", { name: SITE_NAME })
      ).toBeInTheDocument();
      expect(screen.queryByTestId("editor")).toBeNull();

      // jsdom no tiene requestIdleCallback: se usa el temporizador de respaldo.
      await act(async () => {
        await vi.runAllTimersAsync();
      });
      // Precargado y montado, pero oculto mientras se está en el inicio.
      expect(screen.getByTestId("editor")).toHaveTextContent("oculto");
    },
    COLD_IMPORT_TIMEOUT_MS
  );

  it("al abrir el editor antes de que llegue, se ve 'Cargando el editor' y luego el editor", async () => {
    const { App, editorStore } = await loadApp();
    render(<App />);
    act(() => editorStore.getState().newDocument({ width: 100, height: 100 }));
    expect(
      screen.getByRole("status", { name: "Cargando el editor" })
    ).toBeInTheDocument();

    await act(async () => {
      await vi.runAllTimersAsync();
    });
    expect(screen.getByTestId("editor")).toHaveTextContent("abierto");
    expect(
      screen.queryByRole("status", { name: "Cargando el editor" })
    ).toBeNull();
  });
});

describe("indicador de carga", () => {
  it("tapa la pantalla al abrir y al exportar una imagen, pero no al exportar un video", async () => {
    const { App, editorStore } = await loadApp();
    render(<App />);
    const labels = {
      loading: "Abriendo la imagen",
      loadingVideo: "Abriendo el video",
      exporting: "Exportando la imagen",
    } as const;
    for (const [status, label] of Object.entries(labels)) {
      act(() =>
        editorStore.setState({ status: status as keyof typeof labels })
      );
      expect(screen.getByRole("status", { name: label })).toBeInTheDocument();
    }

    // El avance de un video se ve en su diálogo, no con la pantalla tapada.
    act(() => editorStore.setState({ status: "exportingVideo" }));
    expect(screen.queryByRole("status")).toBeNull();
  });
});
