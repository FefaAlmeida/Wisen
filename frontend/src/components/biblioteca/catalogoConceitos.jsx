"use client";

import { Search } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CardConceito } from "@/components/biblioteca/cardConceito";
import { ConceitosSalvos } from "@/components/biblioteca/conceitosSalvos";
import { FiltrosBiblioteca } from "@/components/biblioteca/filtrosBiblioteca";
import { usePublicDemo } from "@/components/demo/mode";
import { State, statusText, useResource } from "@/components/platform/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { demoConceptHref } from "@/data/conceitoDetalhes";

const filtros = {
  todos: null,
  lacunas: "gap",
  revisao: "review",
  dominados: "mastered",
};
const pageSize = 30;

export function CatalogoConceitos() {
  const publicDemo = usePublicDemo();
  const params = useSearchParams();
  const initialFilter = params?.get("filtro");
  const [filtroAtivo, setFiltroAtivo] = useState(
    initialFilter === "salvos" || Object.hasOwn(filtros, initialFilter) ? initialFilter : "todos",
  );
  const [query, setQuery] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [order, setOrder] = useState("personalized");
  const [page, setPage] = useState(1);
  const statusFiltrado = filtros[filtroAtivo];
  const search = new URLSearchParams({ q: searchTerm, order, page, limit: pageSize });
  if (statusFiltrado) search.set("status", statusFiltrado);
  const resource = useResource(`/concepts?${search}`, undefined, { keepPreviousData: true });
  const { items = [], counts } = resource.data ?? {};
  const total = counts?.[statusFiltrado ?? "total"] ?? 0;

  useEffect(() => {
    const term = query.trim();
    if (term === searchTerm) return;
    const timeout = setTimeout(
      () => {
        setSearchTerm(term);
        setPage(1);
      },
      term ? 250 : 0,
    );
    return () => clearTimeout(timeout);
  }, [query, searchTerm]);

  function changeFilter(filter) {
    setFiltroAtivo(filter);
    setPage(1);
  }

  return (
    <>
      <section className="mb-5 w-full">
        <FiltrosBiblioteca
          filtroAtivo={filtroAtivo}
          onFiltroChange={changeFilter}
          counts={counts}
          order={order}
          search={
            <div className="relative min-w-0 flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-wisen-texto-suave"
              />
              <Input
                type="search"
                aria-label="Buscar conceitos"
                placeholder="Buscar conceitos"
                value={query}
                maxLength={200}
                onChange={(event) => setQuery(event.target.value)}
                className="h-10 border-wisen-borda pl-9 text-wisen-titulo placeholder:text-wisen-texto-suave focus-visible:border-wisen-destaque focus-visible:ring-wisen-destaque/25"
              />
            </div>
          }
          onOrderChange={(nextOrder) => {
            setOrder(nextOrder);
            setPage(1);
          }}
        />
      </section>

      {filtroAtivo === "salvos" ? (
        <ConceitosSalvos onExplore={() => changeFilter("todos")} />
      ) : (
        <State resource={resource}>
          <section
            aria-label="Conceitos"
            className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3"
          >
            {items.length ? (
              items.map((concept) => (
                <CardConceito
                  key={concept.id}
                  href={
                    publicDemo ? demoConceptHref(concept.name) : `/paginaConceito?id=${concept.id}`
                  }
                  titulo={concept.name}
                  descricao={concept.description}
                  status={statusText[concept.status]}
                  progresso={
                    statusText[concept.status] && concept.mastery_score != null
                      ? Math.round(concept.mastery_score * 100)
                      : null
                  }
                  ultimaRevisao={concept.last_review}
                />
              ))
            ) : (
              <p className="col-span-full rounded-2xl border border-wisen-borda bg-card p-6 text-sm text-wisen-texto-suave">
                Nenhum conceito encontrado neste filtro.
              </p>
            )}
          </section>
          {(page > 1 || total > pageSize) && (
            <nav
              aria-label="Paginação de conceitos"
              className="mt-5 flex items-center justify-between"
            >
              <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>
                Anterior
              </Button>
              <span>Página {page}</span>
              <Button
                variant="outline"
                disabled={page * pageSize >= total}
                onClick={() => setPage(page + 1)}
              >
                Próxima
              </Button>
            </nav>
          )}
        </State>
      )}
    </>
  );
}
