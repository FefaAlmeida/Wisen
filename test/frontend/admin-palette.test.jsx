import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TabelasDesempenhoAdm } from "../../frontend/src/components/inicioAdm/tabelasDesempenhoAdm.jsx";

describe("paleta do painel de desempenho", () => {
  it("usa as cores do tema no cabeçalho e em todos os níveis da tabela", () => {
    const users = [0.2, 0.6, 0.9, null].map((mastery, index) => ({
      id: index,
      name: `Pessoa ${index + 1}`,
      reviews: 6,
      reads: 4,
      seconds: 180,
      mastery,
    }));

    render(<TabelasDesempenhoAdm dados={{ users, contents: [], gaps: [] }} />);

    const table = within(screen.getByRole("table"));
    expect(table.getByRole("columnheader", { name: "Nível" }).closest("thead")).toHaveClass(
      "bg-secondary",
    );
    expect(table.getByText("Básico")).toHaveClass("bg-muted", "text-muted-foreground");
    expect(table.getByText("Intermediário")).toHaveClass(
      "bg-secondary",
      "text-secondary-foreground",
    );
    expect(table.getByText("Avançado")).toHaveClass("bg-accent", "text-wisen-destaque-texto");
    expect(table.getByText("—")).toHaveClass("text-wisen-texto-suave");
  });
});
