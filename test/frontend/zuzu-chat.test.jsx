import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { ZuzuActivityHelp, ZuzuChat } from "../../frontend/src/components/app/zuzuChat.jsx";
import { PublicDemoProvider } from "../../frontend/src/components/demo/mode.jsx";
import { requisitar } from "../../frontend/src/services/api.js";

vi.mock("../../frontend/src/services/api.js", () => ({ requisitar: vi.fn() }));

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
