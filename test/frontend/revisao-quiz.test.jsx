import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import CentralRevisao from "../../frontend/src/components/centralRevisao/centralRevisao.jsx";
import LiveReviews from "../../frontend/src/components/centralRevisao/live.jsx";
import NovaRevisao from "../../frontend/src/components/centralRevisao/novaRevisao.jsx";
import PainelRevisoes from "../../frontend/src/components/centralRevisao/painelRevisoes.jsx";

const { push, useResource } = vi.hoisted(() => ({ push: vi.fn(), useResource: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("../../frontend/src/components/centralRevisao/layout.jsx", () => ({
  default: ({ children }) => children,
}));
vi.mock("../../frontend/src/components/platform/shared.jsx", async (importOriginal) => ({
  ...(await importOriginal()),
  useResource,
}));

it("agrupa os temas da API e dá acesso aos conceitos que aguardam questões", () => {
  useResource.mockImplementation((path) => ({
    data:
      path === "/reviews/catalog"
        ? {
            items: [
              { id: "eco", name: "Inflação", area: "Economia", total: 1 },
              { id: "bio", name: "Seleção natural", area: "Ciência", total: 2 },
              { id: "sol", name: "Energia solar", area: "Meio ambiente", total: 0 },
            ],
          }
        : null,
  }));
  render(<LiveReviews view="nova" />);
  expect(
    within(screen.getByRole("group", { name: "Economia" })).getByText("Inflação"),
  ).toBeVisible();
  expect(
    within(screen.getByRole("group", { name: "Ciência" })).getByText("Seleção natural"),
  ).toBeVisible();
  expect(screen.queryByRole("checkbox", { name: /Energia solar/ })).toBeNull();
  expect(screen.getByText("Energia solar · Meio ambiente")).toHaveAttribute(
    "href",
    "/paginaConceito?id=sol",
  );
});

it("mostra as contagens do catálogo no cartão da próxima sessão", () => {
  render(
    <PainelRevisoes
      areas={[{ temas: [{ id: "juros" }] }]}
      questoes={[{ id: "q1" }, { id: "q2" }, { id: "q3" }]}
      summary={{
        week: [{ label: "Hoje", total: 0, quizzes: 0, correct: 0 }],
        streak: 0,
        history: [],
      }}
    />,
  );
  const card = within(screen.getByRole("region", { name: "Sua próxima sessão" }));
  expect(card.getByText("Questões disponíveis").nextElementSibling).toHaveTextContent(/^3$/);
  expect(card.getByText("Conceitos disponíveis").nextElementSibling).toHaveTextContent(/^1$/);
  expect(card.queryByText("Tempo para revisar tudo")).not.toBeInTheDocument();
});

it("limita a seleção em bloco a 30 temas antes de enviar à API", async () => {
  const user = userEvent.setup();
  const temas = Array.from({ length: 31 }, (_, index) => ({
    id: `tema-${index}`,
    nome: `Tema ${index + 1}`,
  }));
  render(
    <NovaRevisao
      areas={[{ id: "economia", nome: "Economia", temas }]}
      questoes={temas.map(({ id }) => ({ id, temaId: id }))}
      onStart={vi.fn()}
    />,
  );
  await user.click(screen.getByRole("checkbox", { name: /Economia/ }));
  expect(screen.getByText("Escolha até 30 temas. 30 selecionados.")).toBeInTheDocument();
  const lastTopic = screen.getByText("Tema 31", { exact: true }).closest("label").control;
  expect(lastTopic).toBeDisabled();
  await user.click(screen.getByText("Tema 1", { exact: true }).closest("label").control);
  expect(lastTopic).toBeEnabled();
});

describe("prévia de revisões", () => {
  it("abre com indicadores e leva à preparação em uma página separada", () => {
    render(<CentralRevisao />);
    expect(screen.getByRole("heading", { name: "Central de revisões." })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Resumo das revisões" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Nova revisão" })).toHaveAttribute(
      "href",
      "/paginaRevisoes/nova",
    );
    expect(screen.queryByText("Começar")).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Últimas revisões" })).toBeInTheDocument();
  });
  it("orienta a preparar uma revisão se a sessão for aberta sem assuntos", () => {
    render(<CentralRevisao view="sessao" initialTemas={["inexistente"]} />);
    expect(screen.getByRole("link", { name: "Nova revisão" })).toHaveAttribute(
      "href",
      "/paginaRevisoes/nova",
    );
    expect(screen.queryByRole("button", { name: /Próxima questão/ })).not.toBeInTheDocument();
  });
  it("sai da sessão para a central", async () => {
    const user = userEvent.setup();
    render(<CentralRevisao view="sessao" initialTemas={["juros"]} />);
    await user.click(screen.getByRole("button", { name: "Sair da revisão" }));
    expect(push).toHaveBeenLastCalledWith("/paginaRevisoes");
  });
  it("abre na preparação e combina áreas e temas sem duplicar questões", async () => {
    const user = userEvent.setup();
    render(<CentralRevisao view="nova" />);
    expect(screen.getByRole("button", { name: /Continuar/ })).toBeDisabled();
    expect(screen.queryByText("Qual é um dos objetivos da taxa Selic?")).not.toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: /Economia/ }));
    await user.click(screen.getByRole("checkbox", { name: /Efeito estufa/ }));
    expect(screen.getByText("6 questões selecionadas")).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: /Inflação/ }));
    expect(screen.getByText("4 questões selecionadas")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /Economia/ }).indeterminate).toBe(true);
    await user.click(screen.getByRole("button", { name: /Continuar/ }));
    expect(
      screen.getByRole("heading", { name: "Em qual formato você quer revisar?" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: /Flashcards/ }));
    await user.click(screen.getByRole("button", { name: /Continuar/ }));
    expect(screen.getByRole("heading", { name: "Tudo pronto para começar?" })).toBeInTheDocument();
    expect(screen.queryByText("Tempo estimado")).not.toBeInTheDocument();
    expect(screen.getByText("Flashcards", { exact: true })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Voltar/ }));
    expect(screen.getByRole("radio", { name: /Flashcards/ })).toBeChecked();
    await user.click(screen.getByRole("button", { name: /Continuar/ }));
    await user.click(screen.getByRole("button", { name: /Iniciar revisão/ }));
    const url = new URL(push.mock.calls.at(-1)[0], "http://localhost");
    expect(url.pathname).toBe("/paginaSessaoRevisao");
    expect(url.searchParams.get("formato")).toBe("flashcards");
    expect(new Set(url.searchParams.get("temas").split(","))).toEqual(new Set(["juros", "clima"]));
  });

  it("corrige, bloqueia alterações, preserva respostas e avalia somente ao concluir", async () => {
    const user = userEvent.setup();
    render(<CentralRevisao view="sessao" initialTemas={["juros"]} />);
    expect(screen.getByRole("button", { name: /Próxima questão/ })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Fácil" })).not.toBeInTheDocument();
    const correta = screen.getByRole("button", { name: /Controlar a inflação/ });
    await user.click(correta);
    expect(screen.getByRole("status")).toHaveTextContent("Resposta correta!");
    expect(correta).toHaveAttribute("aria-disabled", "true");
    await user.click(screen.getByRole("button", { name: /Fixar todos os preços/ }));
    expect(correta).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: /Próxima questão/ }));
    await user.click(screen.getByRole("button", { name: /Sempre gratuito/ }));
    expect(screen.getByRole("status")).toHaveTextContent("Resposta incorreta.");
    expect(screen.getByLabelText("Sua resposta está incorreta")).toBeInTheDocument();
    expect(screen.getByLabelText("Alternativa correta")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Anterior/ }));
    expect(screen.getByRole("button", { name: /Controlar a inflação/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await user.click(screen.getByRole("button", { name: /Próxima questão/ }));
    await user.click(screen.getByRole("button", { name: /Concluir revisão/ }));
    expect(screen.getByText("1 de 2 respostas corretas")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Médio" }));
    expect(screen.getByRole("status")).toHaveTextContent("Avaliação da sessão: médio.");
    await user.click(screen.getByRole("button", { name: /Preparar outra revisão/ }));
    expect(push).toHaveBeenLastCalledWith("/paginaRevisoes/nova");
  });

  it("exige revelar flashcards, preserva revelação e conclui sem atribuir acertos", async () => {
    const user = userEvent.setup();
    render(<CentralRevisao view="sessao" initialTemas={["juros"]} initialModo="flashcards" />);
    expect(screen.getByRole("button", { name: /Próxima questão/ })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Revelar resposta" }));
    await user.click(screen.getByRole("button", { name: /Próxima questão/ }));
    await user.click(screen.getByRole("button", { name: /Anterior/ }));
    expect(screen.queryByRole("button", { name: "Revelar resposta" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Próxima questão/ }));
    await user.click(screen.getByRole("button", { name: "Revelar resposta" }));
    await user.click(screen.getByRole("button", { name: /Concluir revisão/ }));
    expect(screen.getByText("2 cartões revisados")).toBeInTheDocument();
    expect(screen.queryByText(/respostas corretas/)).not.toBeInTheDocument();
  });
});
