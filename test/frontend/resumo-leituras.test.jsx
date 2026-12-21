import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ResumoLeituras from "../../frontend/src/components/homeCliente/resumoLeituras";

afterEach(() => vi.unstubAllGlobals());

it("mostra os temas e percentuais carregados da API", async () => {
  const request = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ items: [{ topic: "Ciência", percentage: 66.7 }] }),
  });
  vi.stubGlobal("fetch", request);

  render(<ResumoLeituras />);

  expect(await screen.findByRole("heading", { name: "Ciência" })).toBeInTheDocument();
  expect(screen.getByText("66,7%")).toBeInTheDocument();
  expect(screen.getByText("das suas leituras com tema")).toBeInTheDocument();
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "66.7");
  expect(request).toHaveBeenCalledWith("/api/feed/reading-summary", expect.any(Object));
});

it("exibe o estado vazio quando a conta ainda não tem leituras com tema", async () => {
  vi.stubGlobal("fetch", async () => ({ ok: true, json: async () => ({ items: [] }) }));

  render(<ResumoLeituras />);

  expect(await screen.findByText("Nenhuma leitura com tema")).toBeInTheDocument();
  expect(screen.queryByRole("progressbar")).toBeNull();
});

it("oculta o rótulo genérico de respostas antigas e mantém a base do percentual", async () => {
  vi.stubGlobal("fetch", async () => ({
    ok: true,
    json: async () => ({
      items: [
        { topic: " Sem tema ", percentage: 25 },
        { topic: "Economia", percentage: 75 },
      ],
    }),
  }));

  render(<ResumoLeituras />);

  expect(await screen.findByRole("heading", { name: "Economia" })).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Sem tema" })).not.toBeInTheDocument();
  expect(screen.getByText("75%")).toBeInTheDocument();
  expect(screen.getByText("das suas leituras")).toBeInTheDocument();
});
