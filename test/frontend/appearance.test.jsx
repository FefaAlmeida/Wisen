import { runInNewContext } from "node:vm";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { AppearanceCard } from "@/components/perfil/appearanceCard";
import { initializeTheme, refreshAppearance } from "@/lib/theme";

it("mantém a paleta da marca nas páginas públicas e restaura a escolha nas configurações", async () => {
  const root = document.documentElement;
  const previousPath = window.location.pathname;
  const listeners = new AbortController();
  const themeWindow = {
    location: window.location,
    matchMedia: () => ({ matches: false, addEventListener: vi.fn() }),
    addEventListener: (event, handler) =>
      window.addEventListener(event, handler, { signal: listeners.signal }),
  };

  try {
    localStorage.setItem("wisen-accent", "violet");
    localStorage.setItem("wisen-theme", "dark");
    localStorage.setItem("wisen-landing-theme", "light");
    window.history.replaceState({}, "", "/");
    runInNewContext(initializeTheme, {
      window: themeWindow,
      document,
      localStorage,
    });
    expect(root).toHaveAttribute("data-palette", "wisen");
    expect(root).toHaveAttribute("data-theme", "dark");
    expect(root).toHaveClass("dark");

    window.history.pushState({}, "", "/paginaPerfil");
    act(() => refreshAppearance());
    render(<AppearanceCard />);
    expect(screen.getByRole("radio", { name: "Ameixa e lavanda" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Escuro" })).toBeChecked();
    expect(root).toHaveClass("dark");

    await userEvent.click(screen.getByRole("radio", { name: "Verde-floresta e areia" }));
    expect(root).toHaveAttribute("data-palette", "green");
    expect(localStorage.getItem("wisen-accent")).toBe("green");

    window.history.pushState({}, "", "/demo/paginaInicialCliente");
    act(() => refreshAppearance());
    expect(root).toHaveAttribute("data-palette", "wisen");
    expect(root).not.toHaveClass("dark");

    window.history.pushState({}, "", "/paginaPerfilAdm");
    act(() => refreshAppearance());
    expect(root).toHaveAttribute("data-palette", "green");
    expect(root).toHaveClass("dark");
  } finally {
    listeners.abort();
    window.history.replaceState({}, "", previousPath);
    localStorage.removeItem("wisen-accent");
    localStorage.removeItem("wisen-theme");
    localStorage.removeItem("wisen-landing-theme");
    root.removeAttribute("data-palette");
    root.removeAttribute("data-theme");
    root.classList.remove("dark");
  }
});
