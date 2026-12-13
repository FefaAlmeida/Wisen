import Link from "next/link";
import { notFound } from "next/navigation";
import { Feedback } from "@/components/app/feedback";
import { CardConceito } from "@/components/biblioteca/cardConceito";
import { PublicDemoProvider } from "@/components/demo/mode";
import Home from "@/components/demo/paginaInicialCliente";
import ListaNoticias from "@/components/homeCliente/listaNoticias";
import { Frame } from "@/components/platform/shared";

export const metadata = {
  title: "Demonstração do Wisen",
  robots: { index: false, follow: false },
};

const routes = {
  paginaExplorar: { title: "Notícias", resource: "news", active: "Notícias" },
  paginaBiblioteca: { title: "Biblioteca de conceitos", resource: "concepts", active: "Conceitos" },
  paginaEvento: { title: "Notícia", resource: "news", active: "Notícias", detail: true },
  paginaConceito: { title: "Conceito", resource: "concepts", active: "Conceitos", detail: true },
  paginaConhecimento: { title: "Meu conhecimento", active: "Aprendizado" },
  paginaGuardados: { title: "Meus salvos", active: "Salvos" },
  paginaPerfil: { title: "Perfil" },
  paginaRevisoes: { title: "Revisões", active: "Revisões" },
  "paginaRevisoes/nova": { title: "Nova revisão", active: "Revisões" },
  "paginaRevisoes/hoje": { title: "Revisões de hoje", active: "Revisões" },
  paginaSessaoRevisao: { title: "Sua revisão", active: "Revisões" },
  artigo: { title: "Leitura", active: "Notícias" },
};

async function preview(resource, params) {
  const url = process.env.BACKEND_INTERNAL_URL || "http://localhost:8080/api";
  try {
    const response = await fetch(`${url}/public-preview/${resource}?${params}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    return response.ok ? (await response.json()).items : null;
  } catch {
    return null;
  }
}

export default async function DemoPage({ params, searchParams }) {
  const [{ pagina }, query] = await Promise.all([params, searchParams]);
  const route = pagina.join("/");
  if (route === "paginaInicialCliente") {
    const news = await preview("news", new URLSearchParams());
    return (
      <PublicDemoProvider>
        <Home previewNews={news?.slice(0, 3) ?? null} />
      </PublicDemoProvider>
    );
  }
  const page = Object.hasOwn(routes, route) ? routes[route] : notFound();
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 120) : "";
  const validId =
    typeof query.id === "string" && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(query.id);
  const items =
    page.resource && (!page.detail || validId)
      ? await preview(page.resource, new URLSearchParams(page.detail ? { id: query.id } : { q }))
      : [];
  const item = page.detail ? items?.[0] : null;

  return (
    <PublicDemoProvider>
      <Frame title={item?.title ?? page.title} active={page.active ?? ""}>
        {page.resource && !page.detail && (
          <form action={`/demo/${route}`} className="mb-6 flex flex-wrap gap-2">
            <input
              type="search"
              name="q"
              defaultValue={q}
              maxLength={120}
              aria-label="Buscar na demonstração"
              className="min-h-10 flex-1 rounded-lg border border-wisen-borda bg-card px-3"
            />
            <button
              type="submit"
              className="rounded-lg bg-wisen-destaque px-4 font-semibold dark:text-primary-foreground"
            >
              Buscar
            </button>
          </form>
        )}
        {!page.resource ? (
          <Feedback title="Entre na sua conta para acessar este recurso">
            <Link href="/auth" target="_top" className="font-semibold underline">
              Entrar no Wisen
            </Link>
          </Feedback>
        ) : items === null ? (
          <p role="status">
            O conteúdo está temporariamente indisponível. Tente novamente em instantes.
          </p>
        ) : items.length === 0 ? (
          <p>
            {q || page.detail
              ? "Conteúdo não encontrado."
              : "Ainda não há conteúdo publicado para exibir aqui."}
          </p>
        ) : item ? (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <article className="wisen-panel p-6">
              {item.date && <p className="mb-4 text-sm text-wisen-texto-suave">{item.date}</p>}
              <p className="whitespace-pre-line leading-relaxed">{item.summary}</p>
              {!!item.sources?.length && (
                <ul className="mt-5 space-y-2">
                  {item.sources.map((source) => (
                    <li key={source.url}>
                      <a href={source.url} target="_blank" rel="noreferrer" className="underline">
                        Fonte: {source.name}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </article>
            {!!item.concepts?.length && (
              <aside className="wisen-panel p-6">
                <h2 className="mb-3 font-semibold">Conceitos relacionados</h2>
                <ul className="space-y-2">
                  {item.concepts.map((concept) => (
                    <li key={concept.id}>
                      <Link href={`/demo/paginaConceito?id=${concept.id}`} className="underline">
                        {concept.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </aside>
            )}
          </div>
        ) : page.resource === "news" ? (
          <ListaNoticias
            items={items}
            className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((entry) => (
              <CardConceito
                key={entry.id}
                href={`/paginaConceito?id=${entry.id}`}
                titulo={entry.title}
                descricao={entry.summary}
                readOnly
              />
            ))}
          </div>
        )}
      </Frame>
    </PublicDemoProvider>
  );
}
