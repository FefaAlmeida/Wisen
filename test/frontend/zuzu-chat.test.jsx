import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { ZuzuActivityHelp, ZuzuChat } from "../../frontend/src/components/app/zuzuChat.jsx";
import { PublicDemoProvider } from "../../frontend/src/components/demo/mode.jsx";
import { requisitar } from "../../frontend/src/services/api.js";

vi.mock("../../frontend/src/services/api.js", () => ({ requisitar: vi.fn() }));

async function send(user, message) {
  await user.type(
    screen.getByRole("textbox", { name: "Mensagem para a Zuzu" }),
    `${message}{Enter}`,
  );
}

it("responde à saudação e entende uma pergunta na mesma mensagem", async () => {
  const user = userEvent.setup();
  render(<ZuzuChat open />);
  await send(user, "oi zuzu");
  expect(screen.getByText(/Estou aqui/)).toBeVisible();
  await send(user, "Oi, Zuzu! Onde estão as coisas que eu salvei?");
  expect(screen.getByRole("link", { name: "Abrir Salvos" })).toHaveAttribute(
    "href",
    "/paginaGuardados",
  );
  expect(requisitar).not.toHaveBeenCalled();
});

it.each(["qual seu nome", "Oi, Zuzu! Qual é o seu nome?", "Como você se chama?"])(
  "se apresenta sem consultar o catálogo ao receber %s",
  async (question) => {
    const user = userEvent.setup();
    render(<ZuzuChat open />);
    await send(user, question);
    expect(screen.getByText(/^Sou a Zuzu\./)).toBeVisible();
    expect(requisitar).not.toHaveBeenCalled();
  },
);

it("entende uma pergunta curta sobre a fila no contexto de revisões", async () => {
  requisitar.mockResolvedValueOnce({ total: 0, items: [] });
  const user = userEvent.setup();
  render(<ZuzuChat open />);
  await send(user, "Como faço um quiz?");
  await send(user, "e hoje?");
  expect(requisitar).toHaveBeenCalledWith("/reviews/today");
  expect(await screen.findByText(/Você não tem revisões pendentes/)).toBeVisible();
});

it("explica um conceito do catálogo e reutiliza o assunto para buscar notícias", async () => {
  requisitar
    .mockResolvedValueOnce({
      concepts: [{ id: "c1", name: "Inflação", description: "Aumento generalizado dos preços." }],
    })
    .mockResolvedValueOnce({ relations: [], events: [] })
    .mockResolvedValueOnce({ events: [{ id: "e1", title: "Preços em alta" }] });
  const user = userEvent.setup();
  render(<ZuzuChat open />);
  await send(user, "O que é inflação?");
  expect(await screen.findByText(/Aumento generalizado dos preços/)).toBeVisible();
  expect(screen.getByRole("link", { name: "Ler explicação completa" })).toHaveAttribute(
    "href",
    "/paginaConceito?id=c1",
  );
  await send(user, "e notícias sobre isso?");
  expect(await screen.findByRole("link", { name: "Preços em alta" })).toHaveAttribute(
    "href",
    "/paginaEvento?id=e1",
  );
  expect(requisitar).toHaveBeenNthCalledWith(1, "/discover?q=infla%C3%A7%C3%A3o");
  expect(requisitar).toHaveBeenNthCalledWith(3, "/discover?q=Infla%C3%A7%C3%A3o");
});

it("consulta o catálogo público e mantém os links na demonstração", async () => {
  requisitar.mockResolvedValueOnce({
    items: [{ id: "c1", title: "Inflação", summary: "Aumento generalizado dos preços." }],
  });
  const user = userEvent.setup();
  render(
    <PublicDemoProvider>
      <ZuzuChat open />
    </PublicDemoProvider>,
  );
  await send(user, "O que é inflação?");
  expect(await screen.findByRole("link", { name: "Ler explicação completa" })).toHaveAttribute(
    "href",
    "/demo/paginaConceito?id=c1",
  );
  expect(requisitar).toHaveBeenCalledExactlyOnceWith(
    "/public-preview/concepts?q=infla%C3%A7%C3%A3o",
  );
});

it("encontra uma ideia pela pergunta livre e mostra as conexões do conceito", async () => {
  requisitar
    .mockResolvedValueOnce({ id: "search1" })
    .mockResolvedValueOnce({ status: "processing" })
    .mockResolvedValueOnce({
      status: "completed",
      results: [
        { id: "a1", kind: "article", title: "Preços no mercado", score: 0.89 },
        {
          id: "c1",
          kind: "concept",
          title: "Inflação",
          excerpt: "Aumento generalizado dos preços.",
          score: 0.87,
        },
      ],
    })
    .mockResolvedValueOnce({
      relations: [{ to_id: "c2", name: "Índice de preços", relation: "RELATED_TO" }],
      events: [{ id: "e1", title: "Alta dos alimentos" }],
    });
  const user = userEvent.setup();
  render(<ZuzuChat open />);
  const question = "Por que meu dinheiro compra menos no mercado?";
  await send(user, question);
  expect(requisitar).toHaveBeenNthCalledWith(
    1,
    "/search",
    expect.objectContaining({
      method: "POST",
      body: { query: question.slice(0, -1), limit: 20 },
    }),
  );
  expect(
    await screen.findByText(/Inflação. Aumento generalizado dos preços/, {}, { timeout: 4000 }),
  ).toBeVisible();
  expect(screen.getByRole("link", { name: /Índice de preços/ })).toHaveAttribute(
    "href",
    "/paginaConceito?id=c2",
  );
  expect(screen.getByRole("link", { name: "Alta dos alimentos" })).toHaveAttribute(
    "href",
    "/paginaEvento?id=e1",
  );
  await user.click(screen.getByRole("button", { name: "E notícias sobre isso?" }));
  expect(screen.getByText(/notícias estão ligadas ao conceito de Inflação/)).toBeVisible();
  expect(requisitar).toHaveBeenCalledTimes(4);
});

it("pede mais contexto quando a busca por significado retorna só aproximações fracas", async () => {
  requisitar.mockResolvedValueOnce({ id: "search1" }).mockResolvedValueOnce({
    status: "completed",
    results: [{ id: "c1", kind: "concept", title: "Inflação", score: 0.82 }],
  });
  const user = userEvent.setup();
  render(<ZuzuChat open />);
  await send(user, "Qual a capital de Marte?");
  expect(await screen.findByText(/Não encontrei conteúdo próximo o suficiente/)).toBeVisible();
  expect(requisitar).toHaveBeenCalledTimes(2);
});

it("pede mais contexto quando um artigo fora do assunto tem uma pontuação alta", async () => {
  requisitar.mockResolvedValueOnce({ id: "search1" }).mockResolvedValueOnce({
    status: "completed",
    results: [
      {
        id: "a1",
        kind: "article",
        title: "Compras de Natal de última hora exigem atenção contra golpes online",
        excerpt: "Confira a reputação do site ou loja.",
        score: 0.95,
      },
    ],
  });
  const user = userEvent.setup();
  render(<ZuzuChat open />);
  await send(user, "Qual a capital de Marte?");
  expect(await screen.findByText(/Não encontrei conteúdo próximo o suficiente/)).toBeVisible();
  expect(screen.queryByRole("link", { name: /Compras de Natal/ })).not.toBeInTheDocument();
});

it("oferece a matéria relacionada como link sem colar o trecho da busca", async () => {
  const title = "Compras de Natal de última hora exigem atenção contra golpes online";
  const excerpt = "Confira a reputação do site ou loja.";
  requisitar.mockResolvedValueOnce({ id: "search1" }).mockResolvedValueOnce({
    status: "completed",
    results: [{ id: "a1", kind: "article", title, excerpt, score: 0.91 }],
  });
  const user = userEvent.setup();
  render(<ZuzuChat open />);
  await send(user, "Como posso me proteger de golpes online?");
  expect(await screen.findByRole("link", { name: title })).toHaveAttribute("href", "/artigo?id=a1");
  expect(screen.queryByText(excerpt)).not.toBeInTheDocument();
});

it("responde a uma pergunta digitada e direciona para o progresso", async () => {
  const user = userEvent.setup();
  render(<ZuzuChat open />);
  await user.type(
    screen.getByRole("textbox", { name: "Mensagem para a Zuzu" }),
    "Como vejo minha evolução?{Enter}",
  );
  expect(screen.getByRole("link", { name: "Abrir Aprendizado" })).toHaveAttribute(
    "href",
    "/paginaConhecimento",
  );
  expect(requisitar).not.toHaveBeenCalled();
});

it("consulta a fila de hoje e indica os conceitos pendentes", async () => {
  requisitar.mockResolvedValueOnce({ total: 2, items: [{ id: "r1", name: "Inflação" }] });
  const user = userEvent.setup();
  render(<ZuzuChat open />);
  await user.click(screen.getByRole("button", { name: "O que tenho para estudar hoje?" }));
  expect(requisitar).toHaveBeenCalledWith("/reviews/today");
  expect(await screen.findByText("Você tem 2 revisões pendentes para hoje.")).toBeVisible();
  expect(screen.getByRole("link", { name: "Inflação" })).toHaveAttribute(
    "href",
    "/paginaRevisoes/hoje?id=r1",
  );
});

it("usa os links da demonstração e preserva os dados de conta", async () => {
  const user = userEvent.setup();
  render(
    <PublicDemoProvider>
      <ZuzuChat open />
    </PublicDemoProvider>,
  );
  await user.click(screen.getByRole("button", { name: "O que tenho para estudar hoje?" }));
  expect(await screen.findByRole("link", { name: "Abrir Central de revisões" })).toHaveAttribute(
    "href",
    "/demo/paginaRevisoes",
  );
  expect(requisitar).not.toHaveBeenCalled();
});

it("abre e fecha a dica cadastrada da atividade", async () => {
  const user = userEvent.setup();
  render(
    <ZuzuActivityHelp
      activity={{ hint: "Compare as taxas dos dois empréstimos.", format: "quiz" }}
    />,
  );
  await user.click(screen.getByRole("button", { name: "Pedir uma dica à Zuzu" }));
  expect(screen.getByRole("dialog", { name: "Converse com a Zuzu" })).toBeVisible();
  expect(screen.getByText("Compare as taxas dos dois empréstimos.")).toBeVisible();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
