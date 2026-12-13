import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import PainelRevisoes from "../../frontend/src/components/homeCliente/painelRevisoes";

afterEach(() => vi.unstubAllGlobals());

it("exibe somente os conceitos da API e usa o total da fila", async () => {
  const request = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      total: 4,
      items: [
        { concept_id: "c1", name: "Matriz energética", overdue: true },
        { concept_id: "c2", name: "Energia solar", overdue: false },
      ],
    }),
  });
  vi.stubGlobal("fetch", request);
  render(<PainelRevisoes />);

  expect(await screen.findByText("Matriz energética")).toBeVisible();
  expect(screen.getByText("04")).toBeVisible();
  expect(screen.getByText("Pendente")).toBeVisible();
  expect(screen.getByText("Revisar hoje", { exact: true })).toBeVisible();
  expect(screen.queryByText("Taxa Selic")).toBeNull();
  expect(request).toHaveBeenCalledWith("/api/reviews/today", expect.any(Object));
});

it("mostra a fila vazia quando a conta não tem revisões agendadas", async () => {
  vi.stubGlobal("fetch", async () => ({
    ok: true,
    json: async () => ({ total: 0, items: [] }),
  }));
  render(<PainelRevisoes />);

  expect(await screen.findByText("Você não tem conceitos para revisar hoje.")).toBeVisible();
  expect(screen.getByText("0", { exact: true })).toBeVisible();
  expect(screen.queryByText("Taxa Selic")).toBeNull();
});

it("mostra um erro de carregamento e permite tentar novamente", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: async () => ({ message: "Route GET:/api/reviews/today not found" }),
      })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ total: 0, items: [] }) }),
  );
  render(<PainelRevisoes />);

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Não foi possível carregar suas revisões",
  );
  expect(screen.queryByText(/Route GET/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
  expect(await screen.findByText("Você não tem conceitos para revisar hoje.")).toBeVisible();
});
