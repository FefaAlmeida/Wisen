import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import CatalogPage from "@/app/paginaInicioAdm/catalogo/page";
import ExportsPage from "@/app/paginaInicioAdm/exportacoes/page";
import OverviewPage from "@/app/paginaInicioAdm/page";
import MonitorPage from "@/app/paginaMonitorIa/page";
import { requisitar } from "@/services/api";

vi.mock("@/components/app/appTopBar", () => ({ AppTopBar: () => null }));
vi.mock("@/components/homeCliente/connectionsBackground", () => ({
  ConnectionsBackground: () => null,
}));
vi.mock("@/services/api", () => ({ requisitar: vi.fn() }));

const overview = {
  integrations: { ai: false, email: true },
  budget: { committed: 0, limit: 80, remaining: 80, alerts: [] },
};

it("mostra o status das integrações e links para as áreas administrativas na Visão geral", async () => {
  requisitar.mockImplementation(async (path) => (path === "/admin/overview" ? overview : null));
  render(<OverviewPage />);

  expect(await screen.findByText("E-mails: configurados.")).toBeVisible();
  expect(screen.queryByRole("heading", { name: "Orçamento mensal" })).not.toBeInTheDocument();
  expect(requisitar.mock.calls.map(([path]) => path)).toEqual([
    "/admin/dashboard",
    "/admin/overview",
  ]);
  const navigation = within(screen.getByRole("navigation", { name: "Navegação administrativa" }));
  expect(navigation.getByRole("link", { name: "Gestão de fontes" })).toHaveAttribute(
    "href",
    "/paginaGestaoFonteAdm",
  );
  expect(navigation.getByRole("link", { name: "Catálogo e histórico" })).toHaveAttribute(
    "href",
    "/paginaInicioAdm/catalogo",
  );
  expect(navigation.getByRole("link", { name: "Exportações do TCC" })).toHaveAttribute(
    "href",
    "/paginaInicioAdm/exportacoes",
  );
});

it("mostra diagnóstico, orçamento e processamento no Monitor de IA", async () => {
  requisitar.mockImplementation(async (path) => {
    if (path === "/admin/overview") return overview;
    if (path === "/admin/tasks") {
      return { items: [{ id: "task-1", operation: "analysis", status: "failed" }] };
    }
    return { items: [] };
  });
  render(<MonitorPage />);

  expect(await screen.findByRole("heading", { name: "Orçamento mensal" })).toBeVisible();
  expect(screen.getByText("Nenhuma geração real confirmada.")).toBeVisible();
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Processamento" }));
  await user.click(await screen.findByRole("button", { name: "Tentar novamente" }));
  expect(requisitar).toHaveBeenCalledWith("/admin/actions", {
    method: "POST",
    body: { action: "retry", id: "task-1" },
  });
  expect(await screen.findByText("Alteração salva")).toBeVisible();
});

it("mantém as operações de catálogo e o histórico em uma página própria", async () => {
  requisitar.mockResolvedValue({ items: [] });
  render(<CatalogPage />);

  expect(await screen.findByText("Nenhum registro nesta área.")).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Histórico de alterações" }));
  expect(await screen.findByText("Nenhum registro nesta área.")).toBeVisible();
  expect(requisitar.mock.calls.map(([path]) => path)).toEqual(["/admin/articles", "/admin/audit"]);
});

it("reúne os cinco links de download na página de exportações", () => {
  render(<ExportsPage />);

  const main = within(screen.getByRole("main"));
  expect(
    main.getAllByRole("link", { name: /Baixar CSV/ }).map((link) => link.getAttribute("href")),
  ).toEqual(
    ["interactions", "reviews", "knowledge", "feedback", "generation"].map(
      (dataset) => `/api/admin/export/results?dataset=${dataset}`,
    ),
  );
});
