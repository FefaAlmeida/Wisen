import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import EventPage from "../../frontend/src/app/paginaEvento/page.jsx";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("id=evento-1"),
}));
vi.mock("@/components/sidebar", () => ({ default: () => null }));
vi.mock("@/components/app/appTopBar", () => ({ AppTopBar: () => null }));
vi.mock("@/components/homeCliente/connectionsBackground", () => ({
  ConnectionsBackground: () => null,
}));

afterEach(() => vi.unstubAllGlobals());

const title = "Inflação perde força em outubro";

function renderEvent(summary, news) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({
      ok: true,
      json: async () => ({
        id: "evento-1",
        title,
        summary,
        news,
        concepts: [],
        related: [],
        entities: [],
        articles: [
          {
            id: "artigo-1",
            source: "Agência Brasil",
            title: "Dados da inflação de outubro",
            url: "https://example.com/original",
          },
        ],
      }),
    })),
  );
  render(<EventPage />);
}

it("mostra a matéria publicada inteira e vincula os parágrafos às fontes aprovadas", async () => {
  const closing = "Os dados são do IBGE.";
  renderEvent("Chamada curta para o card", {
    simulated: true,
    paragraphs: [
      { text: "O índice de preços desacelerou em outubro.", references: [1] },
      { text: closing, references: [1] },
    ],
    sources: [
      {
        publisher: "Agência Brasil",
        title: "Dados da inflação",
        url: "https://example.com/fonte-aprovada",
      },
    ],
  });

  expect(await screen.findByRole("heading", { level: 1, name: title })).toBeVisible();
  expect(screen.getByText("Matéria simulada")).toBeVisible();
  expect(screen.getByText(closing)).toBeVisible();
  expect(screen.queryByText("Chamada curta para o card")).not.toBeInTheDocument();
  expect(screen.getAllByRole("link", { name: "Agência Brasil" })[0]).toHaveAttribute(
    "href",
    "https://example.com/fonte-aprovada",
  );
  expect(screen.getByRole("link", { name: "1 publicação" })).toHaveAttribute("href", "#fontes");
  expect(screen.getByRole("link", { name: "Publicação original" })).toHaveAttribute(
    "href",
    "https://example.com/fonte-aprovada",
  );

  expect(screen.queryByRole("heading", { name: "Resumo" })).not.toBeInTheDocument();
});

it("mostra um resumo curto inteiro e dispensa o botão de expansão", async () => {
  const summary = "O índice de preços ficou em 0,14% em outubro.";
  renderEvent(summary);

  expect(await screen.findByText(summary)).toBeVisible();
  expect(screen.queryByRole("button", { name: "Ler resumo completo" })).not.toBeInTheDocument();
  expect(screen.queryByText("Trecho simulado")).not.toBeInTheDocument();
});
