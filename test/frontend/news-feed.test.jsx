import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PaginaExplorar from "../../frontend/src/components/demo/paginaExplorar";
import HomeFeed from "../../frontend/src/components/platform/homeFeed";
import { renderWithToasts } from "./render-with-toasts";

vi.mock("@/components/app/appTopBar", () => ({ AppTopBar: () => null }));
vi.mock("@/components/sidebar", () => ({ default: () => null }));
vi.mock("@/components/footer", () => ({ Footer: () => null }));
vi.mock("@/components/homeCliente/connectionsBackground", () => ({
  ConnectionsBackground: () => null,
}));

const item = {
  id: "evento-1",
  title: "Uma notícia compartilhada",
  summary: "Resumo da notícia",
  topics: ["Economia"],
  updated_at: "2026-11-22",
  source_count: 2,
  recommendation_reason: "Seu interesse em Economia",
  reading_status: "reading",
};

const successMessage = "Preferência salva. Vamos recomendar menos notícias como esta.";

describe.each([
  ["Início", HomeFeed],
  ["Explorar", PaginaExplorar],
])("card de notícias em %s", (_name, Feed) => {
  let dismissed;
  let failDismiss;
  let feedItems;

  beforeEach(() => {
    dismissed = false;
    failDismiss = false;
    feedItems = [item];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url) => {
        if (url === "/api/feed/interactions") {
          if (failDismiss) throw new Error("Sem conexão");
          dismissed = true;
          return { ok: true, json: async () => ({ saved: true }) };
        }
        return {
          ok: true,
          json: async () =>
            url === "/api/auth/profile"
              ? { preferences: { interests: [] } }
              : { items: dismissed ? [] : feedItems },
        };
      }),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it("sorteia capas diferentes para notícias do mesmo assunto e preserva a foto própria", async () => {
    const fotoPropria = "/tour-cliente/noticias.png";
    feedItems = [
      item,
      { ...item, id: "evento-2", title: "Outra notícia de economia" },
      { ...item, id: "evento-3", title: "Notícia com foto própria", image: fotoPropria },
    ];
    renderWithToasts(<Feed />);
    await screen.findByRole("link", { name: item.title });

    const imagens = screen.getAllByRole("article").map((card) => {
      const src = card.querySelector("img").getAttribute("src");
      return new URL(src, window.location.href).searchParams.get("url") ?? src;
    });
    expect(imagens[0]).toMatch(/^\/noticias\/economia-.+\.webp$/);
    expect(imagens[1]).toMatch(/^\/noticias\/economia-.+\.webp$/);
    expect(imagens[0]).not.toBe(imagens[1]);
    expect(imagens[2]).toBe(fotoPropria);
  });

  it("abre pelo título e registra desinteresse, atualizando o feed", async () => {
    const user = userEvent.setup();
    renderWithToasts(<Feed />);
    expect(await screen.findByRole("link", { name: item.title })).toHaveAttribute(
      "href",
      "/paginaEvento?id=evento-1",
    );
    expect(screen.queryByRole("link", { name: /Ler notícia/ })).not.toBeInTheDocument();
    expect(screen.getByText("2 fonte(s)")).toBeInTheDocument();
    expect(screen.getByText("Continuar lendo")).toBeInTheDocument();
    const button = screen.getByRole("button", { name: "Não tenho interesse" });
    expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    await user.click(button);
    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith(
        "/api/feed/interactions",
        expect.objectContaining({
          method: "POST",
          body: expect.any(String),
        }),
      ),
    );
    const [, options] = fetch.mock.calls.find(([url]) => url === "/api/feed/interactions");
    expect(JSON.parse(options.body)).toEqual({
      eventId: item.id,
      type: "dismiss",
      requestId: expect.any(String),
    });
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: item.title })).not.toBeInTheDocument(),
    );
    expect(await screen.findByText(successMessage)).toBeVisible();
  });

  it("mantém a notícia e permite tentar novamente quando salvar falha", async () => {
    failDismiss = true;
    const user = userEvent.setup();
    renderWithToasts(<Feed />);
    await user.click(await screen.findByRole("button", { name: "Não tenho interesse" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Falha ao salvar preferência");
    expect(screen.queryByText(successMessage)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: item.title })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Não tenho interesse" })).toBeEnabled();
    failDismiss = false;
    await user.click(screen.getByRole("button", { name: "Não tenho interesse" }));
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: item.title })).not.toBeInTheDocument(),
    );
  });
});

it("recalcula a ordem desde a primeira página após registrar desinteresse", async () => {
  const second = { ...item, id: "evento-2", title: "Notícia da segunda página" };
  const reordered = { ...item, id: "evento-3", title: "Nova primeira recomendação" };
  let saved = false;
  const feedRequests = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) => {
      const { pathname, searchParams } = new URL(url, window.location.origin);
      if (pathname === "/api/feed/interactions") {
        saved = true;
        return Response.json({ saved });
      }
      if (pathname !== "/api/feed") return Response.json({});
      feedRequests.push(searchParams);
      if (saved) return Response.json({ items: [reordered], sessionId: "ordem-nova" });
      const secondPage = searchParams.get("page") === "2";
      return Response.json({
        items: [secondPage ? second : item],
        hasMore: !secondPage,
        sessionId: "ordem-original",
      });
    }),
  );

  try {
    const user = userEvent.setup();
    renderWithToasts(<PaginaExplorar />);
    await screen.findByRole("link", { name: item.title });
    await user.click(screen.getByRole("button", { name: "Próxima" }));
    await screen.findByRole("link", { name: second.title });
    expect(feedRequests.at(-1).get("sessionId")).toBe("ordem-original");
    const requestCount = feedRequests.length;

    await user.click(screen.getByRole("button", { name: "Não tenho interesse" }));
    expect(await screen.findByRole("link", { name: reordered.title })).toBeVisible();
    expect(feedRequests[requestCount].get("page")).toBe("1");
    expect(feedRequests[requestCount].has("sessionId")).toBe(false);
  } finally {
    vi.unstubAllGlobals();
  }
});
