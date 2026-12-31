import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import InsertMenu, {
  type InsertMenuProps,
} from "./components/InsertMenu/InsertMenu";
import { INSERT_THEMES } from "./constants/insertThemes";
import { saveInsertTheme, THEME_STORAGE_KEY } from "./utils/savedInsertTheme";

/** Abre el menú «Insertar» y devuelve su diálogo. */
const openInsertMenu = async (props: InsertMenuProps = {}) => {
  const user = userEvent.setup();
  const { container, unmount } = render(<InsertMenu {...props} />);
  const trigger = screen.getByRole("button", { name: "Insertar" });
  await user.click(trigger);
  const menu = await screen.findByRole("dialog", { name: "Insertar" });
  return { user, container, trigger, menu, unmount };
};

/** El `id` del diseño que se ve. */
const themeOf = (menu: HTMLElement) =>
  menu.querySelector("[data-theme]")?.getAttribute("data-theme");

const ALL_OPTIONS = {
  date: { onSelect: vi.fn() },
  time: { onSelect: vi.fn() },
  notification: { onSelect: vi.fn() },
  photoFrame: { onSelect: vi.fn() },
  audio: { onSelect: vi.fn() },
  weather: { onSelect: vi.fn() },
};

describe("InsertMenu", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("«Archivos» cierra el menú, deja el foco en su botón y abre el selector de archivos", async () => {
    const { user, container, trigger, menu } = await openInsertMenu();
    const input = container.querySelector<HTMLInputElement>(
      'input[type="file"]'
    ) as HTMLInputElement;
    const openPicker = vi.spyOn(input, "click");

    await user.click(within(menu).getByRole("button", { name: "Archivos" }));
    expect(openPicker).toHaveBeenCalledOnce();
    expect(menu).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("«Cambiar diseño» pasa al siguiente y vuelve al primero, y el elegido se recuerda", async () => {
    const { user, menu, unmount } = await openInsertMenu();
    const change = within(menu).getByRole("button", { name: "Cambiar diseño" });
    expect(themeOf(menu)).toBe("mosaic");
    await user.click(change);
    expect(themeOf(menu)).toBe("scrapbook");
    for (let step = 1; step < INSERT_THEMES.length; step++) {
      await user.click(change);
    }
    expect(themeOf(menu)).toBe("mosaic");

    await user.click(change);
    unmount();
    const reopened = await openInsertMenu();
    expect(themeOf(reopened.menu)).toBe("scrapbook");
  });

  it("si el diseño guardado ya no existe, sale el primero", async () => {
    localStorage.setItem(THEME_STORAGE_KEY, "uno-que-se-quito");
    const { menu } = await openInsertMenu();
    expect(themeOf(menu)).toBe("mosaic");
  });

  it.each(INSERT_THEMES)(
    "en el diseño $id, las opciones tienen su nombre y van en el mismo orden",
    async (theme) => {
      saveInsertTheme(theme);
      const { menu } = await openInsertMenu({ options: ALL_OPTIONS });
      const options = menu.querySelectorAll("[data-option]");
      const names = [
        "Archivos",
        "Clima",
        "Audio",
        "Marco",
        "Notificación",
        "Hora",
        "Fecha",
      ];
      expect(options).toHaveLength(names.length);
      names.forEach((name, index) =>
        expect(options[index]).toHaveAccessibleName(name)
      );
    }
  );

  it("sin audio (un video) no sale su opción, y la desactivada no se puede elegir", async () => {
    const notification = { onSelect: vi.fn(), disabled: true };
    const { user, menu } = await openInsertMenu({
      options: { ...ALL_OPTIONS, audio: undefined, notification },
    });
    expect(within(menu).queryByRole("button", { name: "Audio" })).toBeNull();
    const option = within(menu).getByRole("button", { name: "Notificación" });
    expect(option).toBeDisabled();
    await user.click(option);
    expect(notification.onSelect).not.toHaveBeenCalled();
  });

  it("«¿Qué puedo insertar?», en la cabecera, explica en un acordeón cada cosa que se puede insertar, y al cerrarlo sigue el menú", async () => {
    const { user, menu } = await openInsertMenu();
    await user.click(
      within(menu).getByRole("button", { name: "¿Qué puedo insertar?" })
    );
    const dialog = await screen.findByRole("dialog", {
      name: "¿Qué puedo insertar?",
    });
    // Empieza con todo cerrado.
    const sections = within(dialog).getAllByRole("button");
    expect(sections.map((section) => section.textContent)).toEqual([
      "Archivos",
      "Marco",
      "Notificaciones",
      "Audio",
      "Clima",
      "Fecha",
      "Hora",
    ]);
    expect(within(dialog).queryByRole("region")).toBeNull();

    await user.click(within(dialog).getByRole("button", { name: "Archivos" }));
    for (const kind of [
      /^Imágenes/,
      /^GIFs/,
      /^Stickers Lottie/,
      /^Stickers de Telegram/,
    ]) {
      expect(within(dialog).getByRole("heading", { name: kind })).toBeVisible();
    }
    // Las webs para conseguir stickers se abren en otra pestaña.
    expect(
      within(dialog).getByRole("link", { name: "LottieFiles" })
    ).toHaveAttribute("target", "_blank");

    // Abrir una cierra la anterior.
    await user.click(within(dialog).getByRole("button", { name: "Clima" }));
    expect(within(dialog).getByRole("region", { name: "Clima" })).toBeVisible();
    expect(
      within(dialog).queryByRole("region", { name: "Archivos" })
    ).toBeNull();

    await user.keyboard("{Escape}");
    expect(dialog).not.toBeInTheDocument();
    expect(menu).toBeInTheDocument();
  });
});
