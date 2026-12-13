"use client";

import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Newspaper,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import ReadingTracker from "./readingTracker";
import {
  Exposure,
  Frame,
  Generation,
  Panel,
  requisitar,
  SaveButton,
  State,
  statusText,
  useResource,
} from "./shared";

const simulatedPrefix = "[Análise simulada]";
const conceptStatusColor = {
  gap: "bg-red-500",
  review: "bg-amber-500",
  mastered: "bg-emerald-500",
};

function NewsBody({ news, summary }) {
  const normalized = summary?.trim() ?? "";
  const simulated = news?.simulated ?? normalized.startsWith(simulatedPrefix);
  const content = normalized.startsWith(simulatedPrefix)
    ? normalized.slice(simulatedPrefix.length).trimStart()
    : normalized;
  const paragraphs =
    news?.paragraphs ??
    (content
      ? content.split(/\r?\n(?:[^\S\r\n]*\r?\n)+/).map((text) => ({ text, references: [] }))
      : []);
  if (!paragraphs.length) return null;

  return (
    <div className="border-t border-wisen-borda pt-6 sm:pt-8">
      {simulated && (
        <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-wisen-hover px-3 py-1 text-xs font-medium text-wisen-texto-forte">
          <span className="size-1.5 rounded-full bg-wisen-destaque" aria-hidden="true" />
          {news ? "Matéria simulada" : "Trecho simulado"}
        </p>
      )}
      <div className="max-w-[65ch] space-y-5 text-[1.0625rem] leading-[1.75] text-wisen-texto-forte">
        {paragraphs.map(({ text, references }, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: published paragraphs are read-only and stay in order.
          <p key={`${i}-${text}`} className="whitespace-pre-line wrap-anywhere">
            {text}
            {[...new Set(references)].map((reference) => {
              const source = news.sources[reference - 1];
              return (
                <a
                  key={reference}
                  className="ml-2 text-sm font-medium underline underline-offset-4"
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {source.publisher}
                </a>
              );
            })}
          </p>
        ))}
      </div>
    </div>
  );
}

export default function EventPage() {
  const id = useSearchParams().get("id");
  const resource = useResource(id ? `/events/${id}` : "/feed");
  const [feedback, setFeedback] = useState(null);
  if (!id)
    return (
      <Frame title="Acontecimentos" active="Notícias">
        <Link href="/paginaExplorar">Escolha um evento em Explorar</Link>
      </Frame>
    );
  const data = resource.data;
  const publications = data?.news?.sources ?? data?.articles ?? [];
  const topic = data?.topics?.[0];
  const singlePublication = publications.length === 1 ? publications[0] : null;
  const publisher = singlePublication?.publisher ?? singlePublication?.source;
  const hasContext =
    data && (data.concepts.length > 0 || data.related.length > 0 || data.entities.length > 0);
  async function gap(conceptId) {
    try {
      await requisitar("/interactions", {
        method: "POST",
        body: { conceptId, type: "gap", requestId: crypto.randomUUID() },
      });
      setFeedback({
        text: "Lacuna registrada. Abra o conceito para ver a explicação e as revisões.",
      });
      resource.reload();
    } catch (e) {
      setFeedback({ text: e.message, error: true });
    }
  }

  return (
    <Frame active="Notícias" showConnections={false}>
      <ReadingTracker eventId={data?.id} />
      <div className={`mx-auto ${hasContext ? "max-w-[72rem]" : "max-w-[54rem]"}`}>
        <Link
          href="/paginaExplorar"
          data-wisen-hover="preserve"
          className="mb-3 inline-flex min-h-10 items-center gap-2 rounded-lg text-sm font-medium text-wisen-texto-suave underline-offset-4 hover:text-wisen-titulo hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-wisen-titulo sm:mb-5"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Voltar para notícias
        </Link>
        <State resource={resource}>
          {data && (
            <>
              <Exposure concepts={data.concepts} />
              <div
                className={
                  hasContext
                    ? "grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(16rem,0.36fr)]"
                    : undefined
                }
              >
                <div className="min-w-0">
                  <article className="wisen-panel mb-6 px-5 py-6 sm:px-10 sm:py-9 2xl:px-12">
                    <header className="pb-6">
                      <div
                        className="mb-4 h-[3px] w-8 rounded-full bg-wisen-destaque"
                        aria-hidden="true"
                      />
                      {(topic || publisher) && (
                        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm leading-snug wrap-anywhere text-wisen-texto-suave">
                          {topic && (
                            <span className="font-semibold text-wisen-texto-forte">{topic}</span>
                          )}
                          {publisher && publisher !== topic && <span>{publisher}</span>}
                        </div>
                      )}
                      <h1 className="max-w-[34ch] text-[clamp(1.625rem,2.6vw,2.5rem)] leading-[1.16] font-semibold tracking-[-0.035em] text-balance wrap-anywhere">
                        {data.title}
                      </h1>
                      <div className="mt-5 flex flex-wrap items-center gap-2.5 sm:mt-6">
                        <SaveButton key={id} type="event" id={id} initialSavedId={data.saved_id} />
                        {publications.length > 0 && (
                          <a
                            href="#fontes"
                            data-wisen-hover="preserve"
                            className="inline-flex min-h-10 items-center gap-2 rounded-[10px] px-3 text-sm font-medium text-wisen-texto-forte transition-colors hover:bg-wisen-superficie focus-visible:outline-2 focus-visible:outline-wisen-titulo"
                          >
                            <Newspaper size={16} aria-hidden="true" />
                            {publications.length}{" "}
                            {publications.length === 1 ? "publicação" : "publicações"}
                          </a>
                        )}
                      </div>
                    </header>
                    <NewsBody news={data.news} summary={data.summary} />
                  </article>
                  {publications.length > 0 && (
                    <div id="fontes" className="scroll-mt-40 sm:scroll-mt-24">
                      <Panel title="Fontes da matéria">
                        <ol className="divide-y divide-wisen-borda">
                          {publications.map((article) => (
                            <li key={article.url} className="space-y-1.5 py-4 first:pt-0 last:pb-0">
                              <p className="flex flex-wrap items-baseline gap-x-2 text-sm text-wisen-texto-suave">
                                <span className="font-semibold text-wisen-texto-forte">
                                  {article.publisher ?? article.source}
                                </span>
                                {article.published_at && (
                                  <time dateTime={article.published_at}>
                                    {new Date(article.published_at).toLocaleDateString("pt-BR")}
                                  </time>
                                )}
                              </p>
                              {article.id ? (
                                <Link
                                  className="block wrap-anywhere font-semibold hover:underline underline-offset-4"
                                  href={`/artigo?id=${article.id}`}
                                >
                                  {article.title}
                                </Link>
                              ) : (
                                <p className="wrap-anywhere font-semibold">{article.title}</p>
                              )}
                              <a
                                className="inline-flex min-h-8 items-center gap-1.5 text-sm text-wisen-texto-forte underline underline-offset-4"
                                href={article.url}
                                target="_blank"
                                rel="noreferrer"
                              >
                                Publicação original
                                <ArrowUpRight size={14} aria-hidden="true" />
                              </a>
                            </li>
                          ))}
                        </ol>
                      </Panel>
                    </div>
                  )}
                  <Panel title="Aprofunde o assunto">
                    <Generation key={data.id} target={{ eventId: id }} />
                  </Panel>
                </div>
                {hasContext && (
                  <aside className="min-w-0" aria-label="Contexto da notícia">
                    {data.concepts.length > 0 && (
                      <section
                        aria-labelledby="event-concepts-title"
                        className="wisen-panel mb-6 p-4 sm:p-5"
                      >
                        <h2
                          id="event-concepts-title"
                          className="mb-4 flex items-center gap-2.5 text-base leading-snug font-semibold"
                        >
                          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-wisen-hover">
                            <BookOpen size={17} aria-hidden="true" />
                          </span>
                          Conceitos relacionados
                        </h2>
                        <ul className="space-y-2">
                          {data.concepts.map((concept) => (
                            <li
                              key={concept.id}
                              className="rounded-xl border border-wisen-borda bg-wisen-superficie/60 px-3 pt-1 pb-2"
                            >
                              <Link
                                data-wisen-hover="preserve"
                                className="group flex min-h-10 items-center justify-between gap-2 rounded-sm py-1 text-sm leading-snug font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wisen-titulo"
                                href={`/paginaConceito?id=${concept.id}`}
                              >
                                <span className="min-w-0 wrap-anywhere">{concept.name}</span>
                                <ChevronRight
                                  size={16}
                                  aria-hidden="true"
                                  className="shrink-0 text-wisen-texto-suave group-hover:text-wisen-titulo"
                                />
                              </Link>
                              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-wisen-texto-forte">
                                  <span
                                    aria-hidden="true"
                                    className={`size-1.5 shrink-0 rounded-full ${conceptStatusColor[concept.status] ?? "bg-slate-400"}`}
                                  />
                                  {statusText[concept.status] ?? "Ainda não avaliado"}
                                </span>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="text-xs text-wisen-texto-forte"
                                  onClick={() => gap(concept.id)}
                                >
                                  Não sei
                                </Button>
                              </div>
                            </li>
                          ))}
                        </ul>
                        {feedback && (
                          <p
                            role={feedback.error ? "alert" : "status"}
                            className={`mt-3 flex items-start gap-2 rounded-lg px-3 py-2.5 text-xs leading-relaxed ${feedback.error ? "bg-red-50 dark:bg-red-950/70 text-red-800 dark:text-red-300" : "bg-emerald-50 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-300"}`}
                          >
                            {!feedback.error && (
                              <CheckCircle2
                                size={15}
                                aria-hidden="true"
                                className="mt-0.5 shrink-0"
                              />
                            )}
                            <span className="wrap-anywhere">{feedback.text}</span>
                          </p>
                        )}
                      </section>
                    )}
                    {data.related.length > 0 && (
                      <Panel title="Acontecimentos relacionados">
                        <ul className="space-y-3">
                          {data.related.map((event) => (
                            <li key={event.id}>
                              <Link
                                href={`/paginaEvento?id=${event.id}`}
                                className="wrap-anywhere text-sm font-medium underline underline-offset-4"
                              >
                                {event.title}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </Panel>
                    )}
                    {data.entities.length > 0 && (
                      <Panel title="Instituições e pessoas">
                        <ul className="space-y-3">
                          {data.entities.map((entity) => (
                            <li key={entity.id} className="wrap-anywhere">
                              <p className="font-semibold">{entity.name}</p>
                              {entity.description && (
                                <p className="mt-1 text-sm text-wisen-texto-suave">
                                  {entity.description}
                                </p>
                              )}
                            </li>
                          ))}
                        </ul>
                      </Panel>
                    )}
                  </aside>
                )}
              </div>
            </>
          )}
        </State>
      </div>
    </Frame>
  );
}
