"use client";
import { Popover } from "@base-ui/react/popover";
import { ChevronRight, Info } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { ZuzuActivityHelp } from "@/components/app/zuzuChat";
import Biblioteca from "@/components/biblioteca/biblioteca";
import ConceptDetail, { ConceptPanel } from "@/components/conceito/conceptDetail";
import conceptStyles from "@/components/conceito/conceptDetail.module.css";
import learningStyles from "@/components/meuConhecimento/conhecimento.module.css";
import { GraficoEvolucao } from "@/components/meuConhecimento/graficoEvolucao";
import { HistoricoAtividades } from "@/components/meuConhecimento/historicoAtividades";
import { Button } from "@/components/ui/button";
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

export function Library({ knowledge = false }) {
  return knowledge ? <Knowledge /> : <Biblioteca />;
}

function Knowledge() {
  const resource = useResource("/knowledge");
  return <LearningOverview resource={resource} />;
}

const masteryStatusColor = {
  gap: "bg-red-500",
  review: "bg-amber-500",
  mastered: "bg-emerald-500",
};

function LearningOverview({ resource }) {
  return (
    <Frame
      title={
        <>
          Acompanhe sua <span className="text-wisen-destaque">evolução</span>
        </>
      }
      active="Aprendizado"
    >
      <State resource={resource}>
        <LearningPanels
          items={resource.data?.items ?? []}
          evolution={resource.data?.evolution ?? []}
          activity={resource.data?.activity ?? []}
        />
      </State>
    </Frame>
  );
}

function LearningPanels({ items, evolution, activity }) {
  const assessed = items.filter(
    (c) => c.last_review || ["gap", "review", "mastered"].includes(c.status),
  );
  const consolidated = assessed.filter((c) => c.status === "mastered");
  const reinforce = assessed.filter((c) => c.status === "gap");
  const average = assessed.length
    ? Math.round(
        (assessed.reduce((sum, c) => sum + Number(c.mastery_score ?? 0), 0) / assessed.length) *
          100,
      )
    : null;
  return (
    <div className={learningStyles.overview}>
      <section className={learningStyles.stats} aria-label="Resumo do aprendizado">
        <article className={learningStyles.stat}>
          <div className={learningStyles.statTop}>
            <h2>Nível estimado</h2>
            <Popover.Root>
              <Popover.Trigger
                aria-label="Como o nível é calculado?"
                data-wisen-hover="preserve"
                className="grid size-8 shrink-0 place-items-center rounded-full text-wisen-texto-suave transition-colors hover:text-wisen-link-hover data-open:text-wisen-link-hover"
              >
                <Info size={16} aria-hidden="true" />
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner align="end" sideOffset={6} className="z-50">
                  <Popover.Popup className="w-72 max-w-(--available-width) rounded-xl border border-wisen-borda bg-card p-4 text-sm text-wisen-texto-suave shadow-lg">
                    <Popover.Title className="font-semibold text-wisen-titulo">
                      Como o nível é calculado?
                    </Popover.Title>
                    <Popover.Description className="mt-2">
                      O nível é a média das pontuações dos conceitos avaliados. Um conceito é
                      consolidado ao atingir pelo menos 75 pontos e dois acertos. Erros e dúvidas
                      registradas reiniciam a contagem de acertos.
                    </Popover.Description>
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
          </div>
          <p className="text-3xl font-semibold tracking-tight text-wisen-titulo">
            {average === null ? "Ainda não avaliado" : `${average}/100`}
          </p>
          <span aria-hidden="true" className="h-1 w-10 rounded-full bg-wisen-destaque" />
          {average === null && (
            <Link
              className="inline-flex min-h-10 w-fit items-center rounded-lg bg-wisen-destaque-suave px-4 text-sm font-semibold text-wisen-titulo dark:text-primary-foreground transition-colors hover:bg-wisen-destaque"
              href="/paginaRevisoes"
            >
              Praticar nas revisões
            </Link>
          )}
        </article>
        {[
          ["Conceitos consolidados", consolidated.length],
          ["Conceitos para reforçar", reinforce.length],
        ].map(([label, value]) => (
          <article key={label} className={learningStyles.stat}>
            <h2 className={learningStyles.statTop}>{label}</h2>
            <p className="text-3xl font-semibold tracking-tight text-wisen-titulo">{value}</p>
            <span aria-hidden="true" className="h-1 w-10 rounded-full bg-wisen-destaque" />
          </article>
        ))}
      </section>
      <div className="mb-5 grid min-w-0 items-start gap-5 xl:grid-cols-2">
        <div className="min-w-0">
          <GraficoEvolucao history={evolution} />
        </div>
        <div className="min-w-0">
          <HistoricoAtividades history={activity} />
        </div>
      </div>
      <LearningPanel title="Seu conhecimento por conceito">
        {items.length ? (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {items.map((c) => {
              const id = c.concept_id ?? c.id;
              const status = c.display_status ?? c.status;
              const score = assessed.includes(c)
                ? Math.round(Number(c.mastery_score ?? 0) * 100)
                : null;

              return (
                <li
                  key={id}
                  className="relative min-w-0 rounded-xl border border-wisen-borda bg-wisen-superficie/60 px-4 py-3 transition-colors hover:border-wisen-destaque"
                >
                  <Link
                    data-wisen-hover="preserve"
                    className="group flex items-center justify-between gap-2 rounded-md text-sm leading-snug font-semibold text-wisen-titulo underline-offset-4 after:absolute after:inset-0 after:rounded-xl hover:underline hover:decoration-wisen-link-hover"
                    href={`/paginaConceito?id=${id}`}
                  >
                    <span className="min-w-0 wrap-anywhere">{c.name}</span>
                    <ChevronRight
                      size={16}
                      aria-hidden="true"
                      className="shrink-0 text-wisen-texto-suave group-hover:text-wisen-link-hover"
                    />
                  </Link>
                  <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                    <p className="flex items-center gap-1.5 text-wisen-texto-forte">
                      <span
                        aria-hidden="true"
                        className={`size-1.5 shrink-0 rounded-full ${masteryStatusColor[status] ?? "bg-slate-400"}`}
                      />
                      {statusText[status] ?? "Ainda não avaliado"}
                    </p>
                    {score !== null && (
                      <span className="shrink-0 font-semibold text-wisen-titulo">{score}/100</span>
                    )}
                  </div>
                  {score !== null && (
                    <div
                      aria-hidden="true"
                      className="mt-2 h-1 overflow-hidden rounded-full bg-wisen-borda"
                    >
                      <div
                        className="h-full rounded-full bg-wisen-destaque"
                        style={{ width: `${score}%` }}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p>
            Seu aprendizado aparecerá aqui conforme você avaliar os conceitos e praticar nas
            revisões.
          </p>
        )}
      </LearningPanel>
    </div>
  );
}
function LearningPanel({ title, children }) {
  return (
    <section className={`${learningStyles.panel} mb-5`}>
      <div className={learningStyles.panelHeader}>
        <h2>{title}</h2>
      </div>
      {children}
    </section>
  );
}
export function ConceptPage() {
  const id = useSearchParams().get("id");
  const resource = useResource(`/concepts/${id ?? "missing"}`);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const data = resource.data;
  const aliases = data?.aliases
    ?.map(({ alias }) => alias)
    .filter(
      (alias) =>
        alias.trim().toLocaleLowerCase("pt-BR") !== data.name.trim().toLocaleLowerCase("pt-BR"),
    );
  async function gap() {
    setBusy(true);
    try {
      await requisitar("/interactions", {
        method: "POST",
        body: { conceptId: id, type: "gap", requestId: crypto.randomUUID() },
      });
      setMessage("Lacuna registrada.");
      resource.reload();
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Frame active="Conceitos">
      <State resource={resource}>
        {data && (
          <>
            <Exposure concepts={[data]} />
            <ConceptDetail
              name={data.name}
              description={
                data.description?.trim() || "A definição deste conceito ainda não está disponível."
              }
              status={statusText[data.status]}
              actions={
                <SaveButton key={id} type="concept" id={id} initialSavedId={data.saved_id} />
              }
              connections={(data.relations ?? []).map((relation) => ({
                name: relation.name,
                href: `/paginaConceito?id=${relation.to_id}`,
                relation:
                  relation.relation === "REQUIRES"
                    ? "Pré-requisito"
                    : relation.relation === "PART_OF"
                      ? "Faz parte de"
                      : "Relacionado",
              }))}
              events={(data.events ?? []).map((event) => ({
                title: event.title,
                href: `/paginaEvento?id=${event.id}`,
              }))}
              sidebar={
                <>
                  <ConceptPanel eyebrow="Seu aprendizado" title="Aprenda no seu ritmo">
                    <p className={conceptStyles.muted}>
                      Se este conceito ainda não ficou claro, registre sua dúvida para retomá-lo nas
                      revisões.
                    </p>
                    <div className={conceptStyles.studyActions}>
                      <Button
                        className={conceptStyles.primary}
                        data-wisen-hover="preserve"
                        disabled={busy}
                        onClick={gap}
                      >
                        {busy ? "Registrando…" : "Ainda tenho dúvidas"}
                      </Button>
                      <Link
                        href="/paginaRevisoes"
                        data-wisen-hover="preserve"
                        className={conceptStyles.primary}
                      >
                        Ver minhas revisões
                      </Link>
                    </div>
                    <p role="status" className={conceptStyles.feedback}>
                      {message}
                    </p>
                    {data.has_review_questions === false && data.description?.trim() && (
                      <Generation
                        key={id}
                        operation="questions"
                        target={{ conceptId: id }}
                        onCompleted={resource.reload}
                      />
                    )}
                  </ConceptPanel>
                  {data.history?.length > 0 && (
                    <ConceptPanel eyebrow="Sua trajetória" title="Últimas interações">
                      <ol className={conceptStyles.history}>
                        {data.history.slice(0, 5).map((item) => (
                          <li key={`${item.created_at}-${item.type}`}>
                            <p>
                              {{
                                gap: "Lacuna registrada",
                                correct: "Revisão correta",
                                incorrect: "Revisão incorreta",
                                partial: "Resposta parcial",
                              }[item.type] ?? "Contato com o conceito"}
                            </p>
                            <time dateTime={item.created_at}>
                              {new Date(item.created_at).toLocaleString("pt-BR")}
                            </time>
                          </li>
                        ))}
                      </ol>
                    </ConceptPanel>
                  )}
                </>
              }
            >
              {aliases?.length > 0 && (
                <p className={conceptStyles.muted}>Também chamado de {aliases.join(", ")}.</p>
              )}
            </ConceptDetail>
          </>
        )}
      </State>
    </Frame>
  );
}
export function Reviews({ reviewId }) {
  const query = new URLSearchParams({ today: "true", ...(reviewId ? { id: reviewId } : {}) });
  const resource = useResource(`/reviews?${query}`);
  return (
    <Frame title="Revisões de hoje" active="Revisões">
      <Link
        href={reviewId ? "/paginaRevisoes/hoje" : "/paginaRevisoes"}
        className="mb-5 inline-block underline"
      >
        {reviewId ? "Ver todas as revisões de hoje" : "Voltar à central de revisões"}
      </Link>
      <State resource={resource}>
        {resource.data?.items?.length ? (
          resource.data.items.map((r) => <Review key={r.id} review={r} onDone={resource.reload} />)
        ) : (
          <Panel>
            <div className="flex items-center gap-4">
              <Image
                src="/tour-cliente/revisoes.png"
                alt=""
                width={60}
                height={60}
                className="shrink-0"
                unoptimized
              />
              <div>
                <p>
                  {reviewId
                    ? "Esta revisão não está mais pendente."
                    : "Você não tem revisões pendentes para hoje."}
                </p>
                <p className="mt-1 text-sm text-wisen-texto-suave">
                  <span className="font-medium">Dica da Zuzu.</span> Explore conceitos e registre
                  suas dúvidas para começar.
                </p>
                <Link href="/paginaExplorar" className="mt-3 inline-block underline">
                  Explorar notícias
                </Link>
              </div>
            </div>
          </Panel>
        )}
      </State>
    </Frame>
  );
}
function Review({ review, onDone }) {
  const [selected, setSelected] = useState(null);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [task, setTask] = useState(null);
  const request = useRef(null);
  async function submit(open = false) {
    setBusy(true);
    setError("");
    const value = open ? answer : selected;
    if (request.current?.value !== value) request.current = { value, id: crypto.randomUUID() };
    const requestId = request.current.id;
    try {
      if (open) {
        const t = await requisitar("/generations", {
          method: "POST",
          body: { operation: "grade", reviewId: review.id, answer, requestId },
        });
        setTask(t);
      } else {
        const result = await requisitar("/reviews/answer", {
          method: "POST",
          body: { reviewId: review.id, answer: selected, requestId },
        });
        setFeedback(
          `${result.correct ? "Resposta correta." : "Vamos revisar."} ${result.feedback}`,
        );
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function check() {
    setBusy(true);
    setError("");
    try {
      const t = await requisitar(`/generations/${task.id}`);
      setTask(t);
      if (t.status === "completed") setFeedback(t.result.feedback);
      else if (t.status === "failed") {
        setTask(null);
        setError("Não foi possível avaliar a resposta. Tente novamente.");
      } else setError("Avaliação em andamento. Consulte novamente em alguns instantes.");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel title={review.name}>
      <p className="mb-3 text-xs text-wisen-texto-suave">
        Revisão prevista para{" "}
        {new Date(review.due_at).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}
      </p>
      <p className="mb-5 text-lg font-medium">{review.question.prompt}</p>
      {!feedback && !task && (
        <div className="mb-4">
          <ZuzuActivityHelp activity={{ hint: review.hint, title: review.name, format: "quiz" }} />
        </div>
      )}
      <fieldset disabled={busy || !!feedback || !!task} className="mb-4 space-y-3">
        <legend className="sr-only">Escolha uma resposta</legend>
        {review.question.options?.map((option, index) => (
          <label key={option} className="flex gap-3 rounded-lg border p-3">
            <input
              type="radio"
              name={review.id}
              checked={selected === index}
              onChange={() => setSelected(index)}
            />
            {option}
          </label>
        ))}
      </fieldset>
      <Button disabled={busy || selected === null || !!feedback || !!task} onClick={() => submit()}>
        Corrigir resposta
      </Button>
      <details className="mt-5">
        <summary className="cursor-pointer text-sm underline">
          Prefiro explicar com minhas palavras
        </summary>
        <label htmlFor={`resposta-${review.id}`} className="mt-4 block text-sm">
          Sua explicação
        </label>
        <textarea
          id={`resposta-${review.id}`}
          maxLength={5000}
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          className="my-3 min-h-24 w-full rounded-lg border p-3"
        />
        <Button
          disabled={busy || !answer.trim() || !!task || !!feedback}
          onClick={() => submit(true)}
        >
          Avaliar explicação
        </Button>
      </details>
      {task && !feedback && (
        <Button className="mt-4" variant="outline" disabled={busy} onClick={check}>
          Consultar avaliação
        </Button>
      )}
      {error && (
        <p role="status" className="mt-4">
          {error}
        </p>
      )}
      {feedback && (
        <div role="status" className="mt-5 space-y-3">
          <p>{feedback}</p>
          <Button variant="outline" onClick={onDone}>
            Atualizar revisões
          </Button>
        </div>
      )}
    </Panel>
  );
}
