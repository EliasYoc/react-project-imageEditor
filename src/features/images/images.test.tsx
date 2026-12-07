import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import InsertMenu from "./components/InsertMenu/InsertMenu";

describe("InsertMenu", () => {
  it("«Insertar archivos» está en el menú «Más opciones» y abre el selector de archivos", async () => {
    const user = userEvent.setup();
    const { container } = render(<InsertMenu />);
    expect(
      screen.queryByRole("button", { name: "Insertar archivos" })
    ).toBeNull();

    const input = container.querySelector<HTMLInputElement>(
      'input[type="file"]'
    ) as HTMLInputElement;
    const openPicker = vi.spyOn(input, "click");

    screen.getByRole("button", { name: "Más opciones" }).focus();
    await user.keyboard("{Enter}");
    await user.click(
      screen.getByRole("menuitem", { name: "Insertar archivos" })
    );
    expect(openPicker).toHaveBeenCalledOnce();
  });

  it("«¿Qué puedo insertar?», encima de «Insertar archivos», explica los tipos de archivo", async () => {
    const user = userEvent.setup();
    render(<InsertMenu />);
    await user.click(screen.getByRole("button", { name: "Más opciones" }));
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
    for (const kind of [
      /^Imágenes/,
      /^GIFs/,
      /^Stickers Lottie/,
      /^Stickers de Telegram/,
    ]) {
      expect(within(dialog).getByRole("region", { name: kind })).toBeVisible();
    }
    // Las webs para conseguir stickers se abren en otra pestaña.
    expect(
      within(dialog).getByRole("link", { name: "LottieFiles" })
    ).toHaveAttribute("target", "_blank");
  });
});
