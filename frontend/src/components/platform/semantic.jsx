"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { buscarPorSignificado } from "@/services/buscaSemantica";
export default function SemanticResults({ query }) {
  const [state, setState] = useState({ status: "pending", items: [], error: "" });
  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "pending", items: [], error: "" });
    buscarPorSignificado(query, { limit: 12, signal: controller.signal })
      .then((items) => {
        if (!controller.signal.aborted) setState({ status: "completed", items, error: "" });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setState({ status: "failed", items: [], error: error.message });
      });
    return () => controller.abort();
  }, [query]);
  return (
    <section className="mt-8">
      <h2 className="mb-4 text-xl font-semibold">Resultados por significado</h2>
      {state.status === "pending" && <p role="status">Buscando conteúdos relacionados…</p>}
      {state.error && <p role="status">{state.error}</p>}
      <ul className="space-y-4">
        {state.items.map((item) => (
          <li key={`${item.kind}-${item.id}`}>
            <Link
              className="font-medium underline"
              href={
                item.kind === "concept"
                  ? `/paginaConceito?id=${item.id}`
                  : item.kind === "event"
                    ? `/paginaEvento?id=${item.id}`
                    : item.kind === "entity"
                      ? `/paginaExplorar?q=${encodeURIComponent(item.title)}`
                      : `/artigo?id=${item.id}`
              }
            >
              {item.title}
            </Link>
            <p className="mt-1 text-sm text-wisen-texto-suave">{item.excerpt}</p>
          </li>
        ))}
      </ul>
      {state.status === "completed" && !state.items.length && (
        <p>Nenhum conteúdo relacionado disponível.</p>
      )}
    </section>
  );
}
