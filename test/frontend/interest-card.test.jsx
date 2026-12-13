import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { InterestsCard } from "../../frontend/src/components/perfil/interestsCard.jsx";

describe("cartão de interesses no onboarding", () => {
  it("usa as cores do sistema e oculta os controles internos de salvamento", () => {
    render(
      <InterestsCard
        categories={["Tecnologia", "Economia"]}
        interests={["Tecnologia"]}
        onToggle={vi.fn()}
        showSaveControls={false}
        systemColors
      />,
    );

    expect(screen.getByRole("button", { name: /Tecnologia/ })).toHaveClass(
      "bg-wisen-destaque-suave",
    );
    expect(screen.getByRole("button", { name: /Economia/ })).toHaveClass("bg-wisen-superficie");
    expect(document.querySelector('[data-slot="card"]')).toHaveClass("bg-wisen-superficie");
    expect(screen.queryByText("Seus assuntos estão salvos.")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Salvar interesses" })).not.toBeInTheDocument();
  });

  it("usa a paleta nos cartões de interesse e no indicador de seleção", () => {
    render(
      <InterestsCard
        categories={["Ciência", "Economia"]}
        interests={["Ciência"]}
        onToggle={vi.fn()}
        selectionTiles
      />,
    );

    const selected = screen.getByRole("button", { name: "Ciência", pressed: true });
    const available = screen.getByRole("button", { name: "Economia", pressed: false });
    expect(selected).toHaveClass("bg-accent", "border-wisen-destaque");
    expect(selected.querySelector('[aria-hidden="true"]')).toHaveClass(
      "bg-wisen-acao",
      "text-primary",
    );
    expect(available).toHaveClass("bg-card", "text-wisen-link");
  });
});
