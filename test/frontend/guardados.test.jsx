import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import SavedPage from "../../frontend/src/app/paginaGuardados/page.jsx";
import PainelGuardados from "../../frontend/src/components/guardados/painelGuardados.jsx";
import { requisitar } from "../../frontend/src/services/api.js";
import { renderWithToasts } from "./render-with-toasts";

vi.mock("@/services/api", () => ({
  requisitar: vi.fn(),
}));

vi.mock("@/components/platform/shared", async (importOriginal) => ({
  ...(await importOriginal()),
  Frame: ({ children }) => <main>{children}</main>,
}));

beforeEach(() => {
  localStorage.clear();
  requisitar.mockReset().mockResolvedValue({ user: { id: "demo-user" } });
});

it("começa sem notícias ou conceitos salvos", async () => {
  const user = userEvent.setup();
  renderWithToasts(<PainelGuardados />);
  await user.click(screen.getByRole("tab", { name: /^Conceitos marcados/ }));
  expect(screen.getByText("Nenhum conceito marcado.")).toBeVisible();
  await user.click(screen.getByRole("tab", { name: /^Notícias salvas/ }));
  expect(screen.getByText("Nenhuma notícia salva.")).toBeVisible();
  expect(screen.queryByRole("article")).not.toBeInTheDocument();
});

it("remove e restaura um conceito marcado pelo mesmo controle das notícias salvas", async () => {
  const user = userEvent.setup();
  localStorage.setItem("wisen:demo:saved-news:demo-user", JSON.stringify(["geleiras"]));
  localStorage.setItem("wisen:demo:saved-concepts:demo-user", JSON.stringify(["Taxa Selic"]));
  renderWithToasts(<PainelGuardados />);

  const marcadorNoticia = await screen.findByRole("button", { name: /^Remover dos salvos:/ });
  const classeMarcador = marcadorNoticia.className;
  const abaConceitos = screen.getByRole("tab", { name: /^Conceitos marcados/ });
  await user.click(abaConceitos);
  expect(within(abaConceitos).getByText("1")).toBeVisible();

  expect(screen.queryByText(/^(Em revisão|Lacuna|Dominado)$/)).not.toBeInTheDocument();
  const marcador = screen.getByRole("button", { name: "Remover dos salvos: Taxa Selic" });
  expect(marcador.className).toBe(classeMarcador);

  await user.click(marcador);
  expect(screen.queryByRole("link", { name: "Taxa Selic" })).not.toBeInTheDocument();
  expect(within(abaConceitos).getByText("0")).toBeVisible();
  expect(screen.getByRole("region", { name: "Notificações" })).toHaveTextContent(
    "Conceito removido dos salvos.",
  );

  await user.click(screen.getByRole("button", { name: "Desfazer" }));
  expect(screen.getByRole("link", { name: "Taxa Selic" })).toBeVisible();
  expect(within(abaConceitos).getByText("1")).toBeVisible();
});

it("separa salvos da conta, abre o conceito pelo ID e desfaz uma exclusão no servidor", async () => {
  requisitar.mockImplementation(async (path, config) => {
    if (config?.method === "POST") return { id: "novo-salvo" };
    if (config?.method === "DELETE") return { saved: false };
    if (path === "/saved")
      return {
        items: [
          {
            id: "salvo-1",
            concept_id: "conceito-1",
            title: "Taxa Selic",
            description: "Definição da conta",
            created_at: "2026-11-02T12:00:00Z",
          },
          {
            id: "salvo-2",
            event_id: "noticia-1",
            title: "Notícia da conta",
            description: "Descrição da notícia",
            created_at: "2026-11-01T12:00:00Z",
          },
        ],
      };
    return {};
  });
  const user = userEvent.setup();
  renderWithToasts(<SavedPage />);
  expect(await screen.findByRole("link", { name: "Notícia da conta" })).toHaveAttribute(
    "href",
    "/paginaEvento?id=noticia-1",
  );
  await user.click(screen.getByRole("tab", { name: /^Conceitos marcados/ }));
  expect(screen.getByRole("link", { name: "Taxa Selic" })).toHaveAttribute(
    "href",
    "/paginaConceito?id=conceito-1",
  );
  expect(screen.getByText("Definição da conta")).toBeVisible();
  expect(screen.getByRole("article").querySelector("img")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Remover dos salvos: Taxa Selic" }));
  expect(requisitar).toHaveBeenCalledWith("/saved/salvo-1", { method: "DELETE" });
  await user.click(await screen.findByRole("button", { name: "Desfazer" }));
  expect(requisitar).toHaveBeenCalledWith("/saved", {
    method: "POST",
    body: { id: "conceito-1", type: "concept" },
  });
  expect(await screen.findByRole("link", { name: "Taxa Selic" })).toBeVisible();
});
