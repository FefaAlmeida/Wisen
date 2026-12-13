import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CatalogoConceitos } from "../../frontend/src/components/biblioteca/catalogoConceitos.jsx";
import { DemoContext } from "../../frontend/src/components/demo/mode.jsx";
import PaginaConceito from "../../frontend/src/components/demo/paginaConceito.jsx";
import { ConceptPage } from "../../frontend/src/components/platform/learning.jsx";
import { requisitar } from "../../frontend/src/services/api.js";

vi.mock("@/services/api", () => ({
  requisitar: vi.fn().mockResolvedValue({ user: { id: "test-user" } }),
}));

const navigation = vi.hoisted(() => ({ id: "", name: "Inflação", filter: "todos" }));
vi.mock("next/navigation", () => ({
  useSearchParams: () =>
    new URLSearchParams({
      id: navigation.id,
      conceito: navigation.name,
      filtro: navigation.filter,
    }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("../../frontend/src/components/platform/shared.jsx", async (importOriginal) => ({
  ...(await importOriginal()),
  Frame: ({ children }) => <main>{children}</main>,
}));

describe("detalhe de conceito", () => {
  beforeEach(() => {
    localStorage.clear();
    navigation.id = "";
    navigation.name = "Inflação";
    navigation.filter = "todos";
  });

  it("abre o conceito escolhido e oferece conexões com destinos distintos", () => {
    navigation.name = "Taxa Selic";
    render(<PaginaConceito />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Taxa Selic");
    expect(screen.getByRole("heading", { name: "Na prática" })).toBeVisible();
    expect(screen.getByRole("link", { name: /^Inflação/ })).toHaveAttribute(
      "href",
      "/paginaConceito?conceito=Infla%C3%A7%C3%A3o",
    );
    expect(screen.getByRole("link", { name: "Política monetária" })).toHaveAttribute(
      "href",
      "/paginaConceito?conceito=Pol%C3%ADtica%20monet%C3%A1ria",
    );
  });

  it.each([
    ["Inflação", "Dominado", 85, "#33B27C", "#16734D"],
    ["Taxa Selic", "Em revisão", 60, "#FFD33D", "#8A6500"],
    ["Política monetária", "Lacuna", 25, "#FF6469", "#B4232B"],
  ])("colore o domínio e o status de %s", (name, status, score, indicator, color) => {
    navigation.name = name;
    render(<PaginaConceito />);

    const progress = screen.getByRole("progressbar", { name: `Nível de domínio de ${name}` });
    expect(progress).toHaveValue(score);
    expect(progress.parentElement.style.getPropertyValue("--mastery-indicator")).toBe(indicator);
    expect(progress.parentElement.style.getPropertyValue("--mastery-text")).toBe(color);
    expect(screen.getByText(status).firstElementChild).toHaveStyle({ backgroundColor: indicator });
  });

  it("reinicia as marcações locais ao navegar para outro conceito", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<PaginaConceito />);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Salvar conceito" })).toBeEnabled(),
    );
    await user.click(screen.getByRole("button", { name: "Salvar conceito" }));
    await user.click(screen.getByRole("button", { name: "Ainda tenho dúvidas" }));
    expect(screen.getByRole("button", { name: "Conceito salvo" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("status")).toHaveTextContent("Dúvida marcada");
    navigation.name = "Aquecimento global";
    rerender(<PaginaConceito />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Aquecimento global");
    expect(screen.getByRole("button", { name: "Salvar conceito" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(screen.getByRole("button", { name: "Ainda tenho dúvidas" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("abre conceitos salvos pelo endereço direto e mantém a remoção ao reabrir", async () => {
    const user = userEvent.setup();
    const detail = render(<PaginaConceito />);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Salvar conceito" })).toBeEnabled(),
    );
    await user.click(screen.getByRole("button", { name: "Salvar conceito" }));
    detail.unmount();

    navigation.filter = "salvos";
    const library = render(
      <DemoContext value={true}>
        <CatalogoConceitos />
      </DemoContext>,
    );
    expect(await screen.findByRole("heading", { name: "Conceitos salvos (1)" })).toBeVisible();
    expect(screen.getByRole("link", { name: /^Inflação/ })).toHaveAttribute(
      "href",
      "/paginaConceito?conceito=Infla%C3%A7%C3%A3o",
    );
    expect(screen.queryByRole("link", { name: "Taxa Selic" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remover Inflação dos salvos" }));
    expect(await screen.findByText("Você ainda não salvou nenhum conceito.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Explorar conceitos" }));
    expect(screen.getByRole("button", { name: /^Todas/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("button", { name: "Conceitos salvos" })).not.toBeInTheDocument();
    library.unmount();

    render(<PaginaConceito />);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Salvar conceito" })).toBeEnabled(),
    );
    expect(screen.getByRole("button", { name: "Salvar conceito" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("não substitui um conceito desconhecido por inflação", () => {
    navigation.name = "Não existe";
    render(<PaginaConceito />);
    expect(screen.getByRole("heading", { name: "Conceito não encontrado" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Inflação" })).not.toBeInTheDocument();
  });

  it("abre a definição do banco sem solicitar outra explicação à IA", async () => {
    navigation.id = "conceito-1";
    vi.clearAllMocks();
    requisitar.mockResolvedValueOnce({
      id: navigation.id,
      name: "Produto Interno Bruto",
      description: "O PIB mede o valor dos bens e serviços finais produzidos em um território.",
      aliases: [{ alias: "produto interno bruto" }, { alias: "PIB" }],
    });
    render(<ConceptPage />);

    expect(await screen.findByText(/O PIB mede/)).toBeVisible();
    expect(screen.getByText("Também chamado de PIB.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Explicar conceito" })).not.toBeInTheDocument();
    await waitFor(() =>
      expect(requisitar).toHaveBeenNthCalledWith(2, "/interactions", {
        method: "POST",
        body: { conceptId: "conceito-1", type: "exposure", requestId: expect.any(String) },
      }),
    );
    expect(requisitar).toHaveBeenCalledTimes(2);
  });

  it("mostra o progresso retornado pela API e sinaliza conceitos sem avaliação", async () => {
    requisitar.mockImplementationOnce(async () => ({
      items: [
        {
          id: "conceito-1",
          name: "Taxa Selic",
          status: "review",
          mastery_score: 0.52,
          last_review: "2026-12-01T12:00:00Z",
        },
        { id: "conceito-2", name: "Elasticidade", status: "unassessed", mastery_score: 0 },
      ],
      counts: { total: 2, gap: 0, review: 1, mastered: 0 },
    }));
    render(<CatalogoConceitos />);

    const link = await screen.findByRole("link", { name: "Taxa Selic" });
    expect(link).toHaveAttribute("href", "/paginaConceito?id=conceito-1");
    expect(screen.getByText("52%")).toBeVisible();
    expect(screen.getByText("01/12/2026")).toBeVisible();
    expect(screen.getByText("Ainda não avaliado")).toBeVisible();
    expect(screen.getByText("Nenhuma revisão registrada")).toBeVisible();
    expect(screen.queryByText("0%")).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Ordenar conceitos" })).toHaveTextContent(
      "Mais relevantes",
    );
    expect(screen.getByRole("searchbox", { name: "Buscar conceitos" })).toHaveAttribute(
      "placeholder",
      "Buscar conceitos",
    );

    requisitar.mockResolvedValueOnce({
      items: [],
      counts: { total: 2, gap: 0, review: 1, mastered: 0 },
    });
    await userEvent.click(
      within(screen.getByRole("group", { name: "Filtrar conceitos" })).getByRole("button", {
        name: /Minhas lacunas/,
      }),
    );
    expect(await screen.findByText("Nenhum conceito encontrado neste filtro.")).toBeVisible();
    expect(requisitar).toHaveBeenLastCalledWith(
      expect.stringContaining("status=gap"),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });
});
