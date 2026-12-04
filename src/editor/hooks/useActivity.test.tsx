import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { setAdjusting } from "../../components/ui/adjusting";
import { openOverlaysStore } from "../../components/ui/openOverlays";
import { createInitialState, editorStore } from "../store/editorStore";
import { getActivity, useActivity, type Activity } from "./useActivity";

describe("useActivity", () => {
  beforeEach(() => {
    editorStore.setState({ ...createInitialState(), mode: "text" });
    openOverlaysStore.setState({ count: 0 });
    setAdjusting(false);
  });

  /** Muestra un dato y cuántas veces se ha pintado. */
  const renderActivity = (key: keyof Activity) => {
    let renders = 0;
    const Probe = () => {
      renders += 1;
      return <output>{String(useActivity(key))}</output>;
    };
    render(<Probe />);
    return { renders: () => renders };
  };

  it("cada dato sale de su store y se actualiza al cambiar", () => {
    expect(getActivity()).toEqual({
      isAdjusting: false,
      isWriting: false,
      isDrawing: false,
      isOverlayOpen: false,
    });

    act(() => {
      setAdjusting(true);
      editorStore.setState({ mode: "draw", editingTextId: "texto" });
      openOverlaysStore.setState({ count: 2 });
    });
    expect(getActivity()).toEqual({
      isAdjusting: true,
      isWriting: true,
      isDrawing: true,
      isOverlayOpen: true,
    });
  });

  it("solo vuelve a pintar cuando cambia el dato pedido", () => {
    const { renders } = renderActivity("isDrawing");
    expect(screen.getByRole("status")).toHaveTextContent("false");

    // Cambios de otros datos: no lo vuelven a pintar.
    act(() => {
      setAdjusting(true);
      openOverlaysStore.setState({ count: 1 });
      editorStore.setState({ editingTextId: "texto" });
    });
    expect(renders()).toBe(1);

    act(() => editorStore.setState({ mode: "draw" }));
    expect(screen.getByRole("status")).toHaveTextContent("true");
    expect(renders()).toBe(2);
  });
});
