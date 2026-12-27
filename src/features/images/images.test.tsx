import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import InsertMenu from "./components/InsertMenu/InsertMenu";

describe("InsertMenu", () => {
  it("«Insertar archivos» está en el menú «Insertar» y abre el selector de archivos", async () => {
    const user = userEvent.setup();
    const { container } = render(<InsertMenu />);
    expect(
      screen.queryByRole("button", { name: "Insertar archivos" })
    ).toBeNull();

    const input = container.querySelector<HTMLInputElement>(
      'input[type="file"]'
    ) as HTMLInputElement;
    const openPicker = vi.spyOn(input, "click");

    screen.getByRole("button", { name: "Insertar" }).focus();
    await user.keyboard("{Enter}");
    await user.click(
      screen.getByRole("menuitem", { name: "Insertar archivos" })
    );
    expect(openPicker).toHaveBeenCalledOnce();
  });

  it("«¿Qué puedo insertar?», encima de «Insertar archivos», explica en un acordeón cada cosa que se puede insertar", async () => {
    const user = userEvent.setup();
    render(<InsertMenu />);
    await user.click(screen.getByRole("button", { name: "Insertar" }));
    const items = screen
      .getAllByRole("menuitem")
      .map((item) => item.textContent);
    expect(items).toEqual(["¿Qué puedo insertar?", "Insertar archivos"]);
    expect(screen.getByRole("separator")).toBeInTheDocument();

    await user.click(
      screen.getByRole("menuitem", { name: "¿Qué puedo insertar?" })
    );
    const dialog = await screen.findByRole("dialog", {
      name: "¿Qué puedo insertar?",
    });
    // Empieza con todo cerrado.
    const sections = within(dialog).getAllByRole("button");
    expect(sections.map((section) => section.textContent)).toEqual([
      "Archivos",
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
  });
});
