import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Trash2, X } from "lucide-react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hexToRgb, rgbaToHex } from "../../editor/model/color";
import { GRADIENT_PRESETS } from "../../editor/engine/fill/presets";
import type { Rgba } from "../../editor/model/types";
import { DESKTOP_QUERY } from "../../hooks/useMediaQuery";
import { mockMediaQueries } from "../../test/media";
import { IconButton } from "./Button";
import { ColorControl } from "./ColorControl";
import { ColorPicker } from "./ColorPicker";
import { ConfirmDialog, Dialog } from "./Dialog";
import { ChoiceMenu, Menu } from "./Menu";
import { whileAnyOverlayOpen } from "./openOverlays";
import { Panel } from "./Panel";
import { Segmented } from "./Segmented";
import { CardSection } from "./CardSection";
import { ColorField } from "./ColorField";
import { GradientPresets } from "./GradientPresets";
import { Section } from "./Section";
import { Toolbar, ToolbarButton } from "./Toolbar";
import { VerticalSlider } from "./VerticalSlider";

afterEach(() => mockMediaQueries(() => false));

const asDesktop = () => mockMediaQueries((query) => query === DESKTOP_QUERY);

const PanelHarness = () => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir
      </button>
      <button type="button">Fuera</button>
      <Panel open={open} onOpenChange={setOpen} title="Fondo">
        <button type="button">Dentro</button>
      </Panel>
    </>
  );
};

/** Dos paneles que se pueden pedir en cualquier orden, como los stickers. */
const TwoPanelsHarness = () => {
  const [isWeatherOpen, setIsWeatherOpen] = useState(false);
  const [isTimeOpen, setIsTimeOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setIsWeatherOpen(true)}>
        Editar el clima
      </button>
      <Panel open={isWeatherOpen} onOpenChange={setIsWeatherOpen} title="Clima">
        <button type="button" onClick={() => setIsTimeOpen(true)}>
          Editar la hora
        </button>
      </Panel>
      <Panel open={isTimeOpen} onOpenChange={setIsTimeOpen} title="Hora">
        Hora
      </Panel>
    </>
  );
};

describe("Panel", () => {
  it("en escritorio solo hay uno abierto: abrir otro cierra el anterior, y se puede volver a él", async () => {
    asDesktop();
    const user = userEvent.setup();
    render(<TwoPanelsHarness />);
    const openTitles = () =>
      screen
        .queryAllByRole("dialog")
        .map((panel) => within(panel).getByRole("heading").textContent);
    await user.click(screen.getByRole("button", { name: "Editar el clima" }));
    await user.click(screen.getByRole("button", { name: "Editar la hora" }));
    expect(openTitles()).toEqual(["Hora"]);
    expect(screen.getByRole("dialog")).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Editar el clima" }));
    expect(openTitles()).toEqual(["Clima"]);
  });

  it("en el móvil, una hoja que se abre desde otra no la cierra", async () => {
    const user = userEvent.setup();
    render(<TwoPanelsHarness />);
    await user.click(screen.getByRole("button", { name: "Editar el clima" }));
    await user.click(screen.getByRole("button", { name: "Editar la hora" }));
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog", { name: "Clima" })).toBeInTheDocument();
  });

  it("en el móvil, la hoja se arrastra desde la cabecera, pero no desde lo que abre un botón de ella", async () => {
    render(
      <Panel
        open
        onOpenChange={vi.fn()}
        title="Fondo"
        headerAction={
          <ConfirmDialog
            open
            onOpenChange={vi.fn()}
            title="¿Restablecer?"
            description="Volverá a como empieza."
            confirmLabel="Restablecer"
            onConfirm={vi.fn()}
          />
        }
      >
        Ajustes
      </Panel>
    );
    // Oculta a los lectores de pantalla mientras la pregunta está abierta.
    const sheet = screen.getByRole("dialog", { hidden: true });
    const dragDown = (from: HTMLElement) => {
      fireEvent.pointerDown(from, { clientY: 10, pointerId: 1 });
      fireEvent.pointerMove(from, { clientY: 60, pointerId: 1 });
      const offset = sheet.style.translate;
      fireEvent.pointerUp(from, { clientY: 60, pointerId: 1 });
      return offset;
    };
    expect(dragDown(screen.getByText("Volverá a como empieza."))).toBe("");
    expect(dragDown(screen.getByText("Fondo"))).toBe("0px 50px");
  });

  it("en el móvil es un diálogo modal: Escape lo cierra y el foco vuelve", async () => {
    const user = userEvent.setup();
    render(<PanelHarness />);
    const opener = screen.getByRole("button", { name: "Abrir" });
    await user.click(opener);

    const dialog = screen.getByRole("dialog", { name: "Fondo" });
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    // Modal: lo de fuera queda oculto a los lectores de pantalla.
    expect(screen.queryByRole("button", { name: "Fuera" })).toBeNull();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    // Radix devuelve el foco en el siguiente tick, al desmontar el diálogo.
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it("en escritorio no es modal: tocar fuera (dibujar) no lo cierra", async () => {
    asDesktop();
    const user = userEvent.setup();
    render(<PanelHarness />);
    await user.click(screen.getByRole("button", { name: "Abrir" }));

    const outside = screen.getByRole("button", { name: "Fuera" });
    await user.click(outside);
    expect(screen.getByRole("dialog", { name: "Fondo" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("no quita el foco a lo que se usó mientras se cerraba", async () => {
    asDesktop();
    const user = userEvent.setup();
    render(<PanelHarness />);
    await user.click(screen.getByRole("button", { name: "Abrir" }));

    // Se cierra y, antes de que Radix devuelva el foco (en el siguiente
    // tick, tras la animación), se usa otro control: p. ej. abrir el
    // selector de color justo después de cerrar los pinceles.
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    const outside = screen.getByRole("button", { name: "Fuera" });
    outside.focus();
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(outside).toHaveFocus();
  });
});

describe("Menu", () => {
  it("se abre y se recorre con el teclado", async () => {
    const user = userEvent.setup();
    const onClear = vi.fn();
    render(
      <Menu
        trigger={<button type="button">Más opciones</button>}
        items={[
          { label: "Abrir otra foto", onSelect: vi.fn() },
          {
            label: "Borrar el dibujo",
            icon: Trash2,
            onSelect: onClear,
            isDanger: true,
          },
        ]}
      />
    );
    screen.getByRole("button", { name: "Más opciones" }).focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("menu")).toBeInTheDocument();
    await user.keyboard("{ArrowDown}{Enter}");
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
  });
});

describe("capas abiertas", () => {
  it("avisan al abrirse la primera y al cerrarse la última", async () => {
    asDesktop();
    const user = userEvent.setup();
    const onLastClose = vi.fn();
    const onFirstOpen = vi.fn(() => onLastClose);
    const stopWatching = whileAnyOverlayOpen(onFirstOpen);
    render(
      <>
        <PanelHarness />
        <Menu
          trigger={<button type="button">Más opciones</button>}
          items={[{ label: "Duplicar", onSelect: vi.fn() }]}
        />
      </>
    );

    await user.click(screen.getByRole("button", { name: "Abrir" }));
    expect(onFirstOpen).toHaveBeenCalledTimes(1);

    // Un menú encima del panel (en escritorio no es modal): sigue abierto.
    screen.getByRole("button", { name: "Más opciones" }).focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("menu")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(onFirstOpen).toHaveBeenCalledTimes(1);
    expect(onLastClose).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(onLastClose).toHaveBeenCalledTimes(1);
    stopWatching();
  });
});

describe("ChoiceMenu", () => {
  const options = [
    { value: "circle", label: "Círculos" },
    { value: "square", label: "Cuadrados" },
    { value: "star", label: "Estrellas" },
  ] as const;

  it("marca la opción elegida y cambia con el teclado", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ChoiceMenu
        trigger={<button type="button">Formas</button>}
        label="Forma"
        value="square"
        onChange={onChange}
        options={options}
      />
    );
    screen.getByRole("button", { name: "Formas" }).focus();
    await user.keyboard("{Enter}");

    expect(screen.getByRole("group", { name: "Forma" })).toBeInTheDocument();
    const checked = screen
      .getAllByRole("menuitemradio")
      .filter((item) => item.getAttribute("aria-checked") === "true");
    expect(checked.map((item) => item.textContent)).toEqual(["Cuadrados"]);

    // Enter abre con el foco en la primera opción; la flecha baja una.
    await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    expect(onChange).toHaveBeenCalledWith("star");
    expect(screen.queryByRole("menu")).toBeNull();
  });
});

const DialogFromMenuHarness = () => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Menu
        trigger={<IconButton icon={Trash2} aria-label="Opciones" />}
        items={[{ label: "Ayuda", onSelect: () => setIsOpen(true) }]}
      />
      <Dialog open={isOpen} onOpenChange={setIsOpen} title="Ayuda">
        Texto
      </Dialog>
    </>
  );
};

describe("Dialog", () => {
  it("abierto desde una opción de un menú, al cerrarse el foco vuelve al botón del menú", async () => {
    const user = userEvent.setup();
    render(<DialogFromMenuHarness />);
    await user.click(screen.getByRole("button", { name: "Opciones" }));
    await user.click(screen.getByRole("menuitem", { name: "Ayuda" }));
    expect(screen.getByRole("dialog", { name: "Ayuda" })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Opciones" })).toHaveFocus()
    );
  });
});

describe("ConfirmDialog", () => {
  it("solo confirma con el botón de confirmar", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="¿Borrar el dibujo?"
        description="Se puede deshacer."
        confirmLabel="Borrar"
        onConfirm={onConfirm}
        isDestructive
      />
    );
    const dialog = screen.getByRole("alertdialog", {
      name: "¿Borrar el dibujo?",
    });
    expect(dialog).toHaveAccessibleDescription("Se puede deshacer.");
    // El foco empieza en "Cancelar" (lo seguro).
    expect(screen.getByRole("button", { name: "Cancelar" })).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onConfirm).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Borrar" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

describe("Segmented", () => {
  it("es un grupo de radio: Tab entra en la opción elegida y las flechas cambian", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Segmented
        label="Modo"
        value="draw"
        onChange={onChange}
        items={[
          { value: "draw", label: "Dibujar" },
          { value: "text", label: "Texto" },
        ]}
      />
    );
    expect(
      screen.getByRole("radiogroup", { name: "Modo" })
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Dibujar" })).toBeChecked();

    await user.tab();
    expect(screen.getByRole("radio", { name: "Dibujar" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Texto" })).toHaveFocus();
    await user.keyboard(" ");
    expect(onChange).toHaveBeenCalledWith("text");
  });

  it("volver a pulsar la opción elegida no la deselecciona", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Segmented
        label="Forma"
        value="linear"
        onChange={onChange}
        items={[
          { value: "linear", label: "Lineal" },
          { value: "radial", label: "Radial" },
        ]}
      />
    );
    await user.click(screen.getByRole("radio", { name: "Lineal" }));
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("VerticalSlider", () => {
  it("se mueve con las flechas y anuncia el valor legible", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <VerticalSlider
        label="Tamaño"
        value={10}
        min={0}
        max={100}
        onChange={onChange}
        valueText="10 px"
      />
    );
    const slider = screen.getByRole("slider", { name: "Tamaño" });
    expect(slider).toHaveAttribute("aria-valuetext", "10 px");
    expect(slider).toHaveAttribute("aria-orientation", "vertical");
    slider.focus();
    await user.keyboard("{ArrowUp}");
    expect(onChange).toHaveBeenCalledWith(11);
  });
});

describe("CardSection", () => {
  it("es una región con el nombre de su título, que usa el nivel pedido", () => {
    render(
      <CardSection title="Dibujo" headingLevel={3}>
        <button type="button">Lápiz</button>
      </CardSection>
    );
    const section = screen.getByRole("region", { name: "Dibujo" });
    expect(
      within(section).getByRole("heading", { level: 3, name: "Dibujo" })
    ).toBeInTheDocument();
    expect(
      within(section).getByRole("button", { name: "Lápiz" })
    ).toBeInTheDocument();
  });
});

describe("CardSection con icono", () => {
  it("el icono es decorativo: el nombre de la sección sigue siendo su título", () => {
    const { container } = render(
      <CardSection title="Instagram" headingLevel={2} icon={X}>
        <button type="button">Publicación</button>
      </CardSection>
    );
    expect(
      screen.getByRole("region", { name: "Instagram" })
    ).toBeInTheDocument();
    expect(container.querySelector("h2 svg")).toHaveAttribute(
      "aria-hidden",
      "true"
    );
  });
});

describe("ColorField", () => {
  it("abre su selector en un globo; tocar el botón otra vez lo cierra, y Escape también", async () => {
    const user = userEvent.setup();
    render(
      <ColorField
        label="Color"
        color={{ r: 255, g: 0, b: 0, a: 1 }}
        onChange={() => {}}
      />
    );
    const button = screen.getByRole("button", { name: "Color" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("dialog", { name: "Color" })).toBeNull();

    await user.click(button);
    const popover = screen.getByRole("dialog", { name: "Color" });
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(within(popover).getAllByRole("slider").length).toBeGreaterThan(0);

    await user.click(button);
    expect(screen.queryByRole("dialog", { name: "Color" })).toBeNull();
    expect(button).toHaveAttribute("aria-expanded", "false");

    await user.click(button);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Color" })).toBeNull();
    expect(button).toHaveFocus();
  });

  it("pasa al selector lo suyo: header arriba, footer abajo y sin «Hex» si se pide", async () => {
    const user = userEvent.setup();
    render(
      <ColorField
        label="Color"
        color={{ r: 255, g: 0, b: 0, a: 1 }}
        onChange={() => {}}
        hasHexInput={false}
        header={<p>Arriba</p>}
        footer={<p>Abajo</p>}
      />
    );
    await user.click(screen.getByRole("button", { name: "Color" }));
    const popover = screen.getByRole("dialog", { name: "Color" });
    const [colorArea] = within(popover).getAllByRole("slider");
    const isBefore = (first: Node, second: Node) =>
      Boolean(
        first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING
      );

    expect(isBefore(within(popover).getByText("Arriba"), colorArea)).toBe(true);
    expect(isBefore(colorArea, within(popover).getByText("Abajo"))).toBe(true);
    expect(within(popover).queryByLabelText("Hex")).toBeNull();
  });
});

describe("color", () => {
  it("convierte entre hex y RGB", () => {
    expect(rgbaToHex({ r: 255, g: 0, b: 128 })).toBe("#ff0080");
    expect(hexToRgb("#ff0080")).toEqual({ r: 255, g: 0, b: 128 });
    expect(hexToRgb("0f8")).toEqual({ r: 0, g: 255, b: 136 });
    expect(hexToRgb("#12")).toBeNull();
  });

  const red: Rgba = { r: 255, g: 0, b: 0, a: 0.5 };

  it("el campo hex y las muestras cambian el color (sin tocar la transparencia)", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ColorPicker
        color={red}
        onChange={onChange}
        hasAlpha
        swatches={[{ r: 0, g: 0, b: 255, a: 1 }]}
      />
    );
    const hex = screen.getByLabelText("Hex");
    fireEvent.change(hex, { target: { value: "00ff00" } });
    expect(onChange).toHaveBeenLastCalledWith({ r: 0, g: 255, b: 0, a: 0.5 });

    await user.click(screen.getByRole("button", { name: "Color #0000ff" }));
    expect(onChange).toHaveBeenLastCalledWith({ r: 0, g: 0, b: 255, a: 1 });
  });

  it("el código hex se escribe dígito a dígito; con tres, se completa al salir del campo", async () => {
    const user = userEvent.setup();
    const Picker = () => {
      const [color, setColor] = useState(red);
      return <ColorPicker color={color} onChange={setColor} />;
    };
    render(<Picker />);
    const hex = screen.getByLabelText("Hex");
    await user.clear(hex);
    await user.type(hex, "336699");
    expect(hex).toHaveValue("#336699");

    await user.clear(hex);
    await user.type(hex, "f80");
    expect(hex).toHaveValue("#f80");
    await user.tab();
    expect(hex).toHaveValue("#ff8800");
  });

  it("con swatchesKeepAlpha, una muestra conserva la transparencia, salvo que el color sea invisible", async () => {
    const onChange = vi.fn();
    const picker = (a: number) => (
      <ColorPicker
        color={{ ...red, a }}
        onChange={onChange}
        hasAlpha
        swatches={[{ r: 0, g: 0, b: 255, a: 1 }]}
        swatchesKeepAlpha
      />
    );
    const { rerender } = render(picker(0.3));
    const swatch = screen.getByRole("button", { name: "Color #0000ff" });
    await userEvent.click(swatch);
    expect(onChange).toHaveBeenLastCalledWith({ r: 0, g: 0, b: 255, a: 0.3 });

    rerender(picker(0));
    await userEvent.click(swatch);
    expect(onChange).toHaveBeenLastCalledWith({ r: 0, g: 0, b: 255, a: 1 });
  });

  it("el campo «Hex» sale por defecto y se oculta con hasHexInput={false}", () => {
    const { rerender } = render(<ColorPicker color={red} onChange={vi.fn()} />);
    expect(screen.getByLabelText("Hex")).toBeInTheDocument();
    rerender(
      <ColorPicker color={red} onChange={vi.fn()} hasHexInput={false} />
    );
    expect(screen.queryByLabelText("Hex")).toBeNull();
  });

  it("sin transparencia, el color elegido siempre es opaco", () => {
    const onChange = vi.fn();
    render(<ColorPicker color={red} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Hex"), {
      target: { value: "00ff00" },
    });
    expect(onChange).toHaveBeenLastCalledWith({ r: 0, g: 255, b: 0, a: 1 });
  });

  it("sin transparencia, no se reajusta con el color que él mismo eligió", () => {
    // Ese reajuste causaba el bucle "Maximum update depth exceeded" al
    // arrastrar. Se nota en el blanco: no tiene tono, así que el selector
    // perdía el que había elegido el usuario.
    const Harness = () => {
      const [color, setColor] = useState<Rgba>({ r: 0, g: 0, b: 255, a: 1 });
      return <ColorPicker color={color} onChange={setColor} />;
    };
    render(<Harness />);
    const area = screen.getByRole("slider", { name: "Color" });
    // react-colorful lee `keyCode` (user-event no lo rellena).
    for (let step = 0; step < 20; step++) {
      fireEvent.keyDown(area, { key: "ArrowLeft", keyCode: 37 });
    }

    expect(screen.getByLabelText("Hex")).toHaveValue("#ffffff");
    expect(screen.getByRole("slider", { name: "Hue" })).toHaveAttribute(
      "aria-valuenow",
      "240"
    );
  });

  it("con minAlpha y maxAlpha, la transparencia no sale de ellos (barra y muestras)", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const Harness = () => {
      const [color, setColor] = useState<Rgba>({ ...red, a: 0.6 });
      return (
        <ColorPicker
          color={color}
          onChange={(next) => {
            onChange(next);
            setColor(next);
          }}
          hasAlpha
          minAlpha={0.5}
          maxAlpha={0.9}
          swatches={[{ r: 0, g: 0, b: 255, a: 0.2 }]}
        />
      );
    };
    render(<Harness />);
    const alpha = screen.getByRole("slider", { name: "Alpha" });
    for (let step = 0; step < 20; step++) {
      fireEvent.keyDown(alpha, { key: "ArrowLeft", keyCode: 37 });
    }
    expect(onChange).toHaveBeenLastCalledWith({ r: 255, g: 0, b: 0, a: 0.5 });
    expect(alpha).toHaveAttribute("aria-valuenow", "50");
    for (let step = 0; step < 20; step++) {
      fireEvent.keyDown(alpha, { key: "ArrowRight", keyCode: 39 });
    }
    expect(onChange).toHaveBeenLastCalledWith({ r: 255, g: 0, b: 0, a: 0.9 });

    await user.click(screen.getByRole("button", { name: "Color #0000ff" }));
    expect(onChange).toHaveBeenLastCalledWith({ r: 0, g: 0, b: 255, a: 0.5 });
  });

  it("el botón de color es un botón real que abre el selector", async () => {
    const user = userEvent.setup();
    render(
      <ColorControl label="Color del pincel" color={red} onChange={vi.fn()} />
    );
    await user.tab();
    const button = screen.getByRole("button", { name: "Color del pincel" });
    expect(button).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(
      screen.getByRole("dialog", { name: "Color del pincel" })
    ).toBeInTheDocument();
  });

  it("en escritorio se abre en un globo junto al botón", async () => {
    asDesktop();
    const user = userEvent.setup();
    render(
      <ColorControl
        label="Color del texto"
        color={red}
        onChange={vi.fn()}
        hasAlpha
      />
    );
    await user.click(screen.getByRole("button", { name: "Color del texto" }));
    expect(
      screen.getByRole("dialog", { name: "Color del texto" })
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Hex")).toBeInTheDocument();
  });

  it("deshabilitado no abre nada", async () => {
    const user = userEvent.setup();
    render(
      <ColorControl
        label="Color del texto"
        color={red}
        onChange={vi.fn()}
        disabled
      />
    );
    await user.click(screen.getByRole("button", { name: "Color del texto" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("GradientPresets", () => {
  it("cada casilla es un botón con el nombre del degradado y lo entrega al pulsarla", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const [first, second] = GRADIENT_PRESETS;
    render(
      <GradientPresets
        presets={GRADIENT_PRESETS}
        toCss={() => "none"}
        minSize={48}
        onSelect={onSelect}
      />
    );
    const group = screen.getByRole("group", { name: "Degradados" });
    expect(within(group).getAllByRole("button")).toHaveLength(
      GRADIENT_PRESETS.length
    );
    await user.click(screen.getByRole("button", { name: second.label }));
    expect(onSelect).toHaveBeenCalledWith(second);
    expect(onSelect).not.toHaveBeenCalledWith(first);
  });

  it("con grupos, cada título va encima de las casillas de su grupo", () => {
    const presets = [
      { id: "a", label: "A", kind: "Lineal" },
      { id: "b", label: "B", kind: "Lineal" },
      { id: "c", label: "C", kind: "Radial" },
    ];
    render(
      <GradientPresets
        presets={presets}
        toCss={() => "none"}
        minSize={48}
        isScrollable
        groupOf={(preset) => preset.kind}
        onSelect={vi.fn()}
      />
    );
    const group = screen.getByRole("group", { name: "Degradados" });
    // El título va justo antes de sus casillas, y abarca sus columnas.
    expect(
      Array.from(
        group.children,
        (child) => child.textContent || child.getAttribute("aria-label")
      )
    ).toEqual(["Lineal", "A", "B", "Radial", "C"]);
    expect(screen.getByText("Lineal").style.gridColumn).toBe("1 / span 2");
    expect(screen.getByText("Radial").style.gridColumn).toBe("3 / span 1");
    expect(screen.getByRole("button", { name: "C" }).style.gridColumn).toBe(
      "3"
    );
  });
});

describe("Section", () => {
  it("el título es un h3 y da nombre a la región", () => {
    render(
      <Section title="Atajos">
        <p>Contenido</p>
      </Section>
    );
    const region = screen.getByRole("region", { name: "Atajos" });
    expect(
      within(region).getByRole("heading", { level: 3, name: "Atajos" })
    ).toBeTruthy();
    expect(within(region).getByText("Contenido")).toBeTruthy();
  });
});

describe("Toolbar", () => {
  it("Tab entra una sola vez y las flechas pasan de un botón a otro, saltando los deshabilitados", async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Antes</button>
        <Toolbar label="Herramientas">
          <ToolbarButton>
            <IconButton icon={Trash2} aria-label="Uno" />
          </ToolbarButton>
          <ToolbarButton>
            <IconButton icon={Trash2} aria-label="Dos" disabled />
          </ToolbarButton>
          <ToolbarButton>
            <IconButton icon={Trash2} aria-label="Tres" />
          </ToolbarButton>
        </Toolbar>
        <button type="button">Después</button>
      </>
    );
    expect(screen.getByRole("toolbar", { name: "Herramientas" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Antes" }));
    await user.tab();
    expect(screen.getByRole("button", { name: "Uno" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("button", { name: "Tres" })).toHaveFocus();
    // Un solo Tab sale de la barra, sin recorrer cada botón.
    await user.tab();
    expect(screen.getByRole("button", { name: "Después" })).toHaveFocus();
  });
});
