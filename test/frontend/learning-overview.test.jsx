import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import LearningPage from "../../frontend/src/app/paginaConhecimento/page.jsx";
import { requisitar } from "../../frontend/src/services/api.js";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock("@/services/api", () => ({ requisitar: vi.fn() }));
vi.mock("@/components/platform/shared", async (importOriginal) => {
  const original = await importOriginal();
  return {
    ...original,
    Frame: ({ title, children }) => (
      <main>
        <h1>{title}</h1>
        {children}
      </main>
    ),
  };
});

describe("painel de aprendizado conectado", () => {
  beforeEach(() => vi.clearAllMocks());

  it("calcula o nível apenas com conceitos avaliados e mantém os não avaliados explícitos", async () => {
    requisitar.mockResolvedValue({
      items: [
        {
          id: "1",
          name: "Selic",
          status: "mastered",
          display_status: "review",
          mastery_score: "0.8",
        },
        { id: "2", name: "Inflação", status: "gap", mastery_score: "0.2" },
        { id: "3", name: "Clima", status: "unassessed", mastery_score: "0" },
      ],
      activity: [
        {
          id: "activity-1",
          kind: "gap",
          target_id: "2",
          title: "Inflação",
          occurred_at: "2026-12-07T10:00:00Z",
        },
      ],
    });
    render(<LearningPage />);
    expect(await screen.findByText("50/100")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Acompanhe sua evolução");
    const unassessed = screen.getByRole("link", { name: "Clima" }).closest("li");
    expect(within(unassessed).getByText("Ainda não avaliado")).toBeVisible();
    expect(within(unassessed).queryByText("0/100")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Praticar nas revisões" })).not.toBeInTheDocument();
    const user = userEvent.setup();
    const help = screen.getByRole("button", { name: "Como o nível é calculado?" });
    expect(help).toHaveAttribute("aria-expanded", "false");
    await user.click(help);
    const explanation = await screen.findByRole("dialog", { name: "Como o nível é calculado?" });
    expect(within(explanation).getByText(/75 pontos e dois acertos/)).toBeVisible();
    await user.keyboard("{Escape}");
    expect(help).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("link", { name: "Consultar conceitos" })).not.toBeInTheDocument();
    expect(screen.getByText("Registrou uma dúvida")).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Conceitos consolidados" }).parentElement,
    ).toHaveTextContent("1");
  });

  it("orienta quem ainda não tem dados, sem exibir um nível zero", async () => {
    requisitar.mockResolvedValue({ items: [] });
    render(<LearningPage />);
    expect(await screen.findByText("Ainda não avaliado")).toBeVisible();
    const level = screen.getByRole("heading", { name: "Nível estimado" }).closest("article");
    expect(within(level).getByRole("link", { name: "Praticar nas revisões" })).toHaveAttribute(
      "href",
      "/paginaRevisoes",
    );
    expect(screen.queryByText("0/100")).not.toBeInTheDocument();
    expect(screen.getByText(/Seu aprendizado aparecerá aqui/)).toBeVisible();
  });

  it("leva aos planos quando o acesso é restrito", async () => {
    requisitar.mockRejectedValue(
      Object.assign(new Error("Recurso restrito"), { code: "PLAN_REQUIRED" }),
    );
    render(<LearningPage />);
    expect(await screen.findByRole("link", { name: "Ver planos" })).toHaveAttribute(
      "href",
      "/pagamento",
    );
    expect(screen.queryByText("Taxa Selic")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Praticar nas revisões" })).not.toBeInTheDocument();
  });
});
