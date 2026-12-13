"use client";

import { Dialog } from "@base-ui/react/dialog";
import { Send, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import Link from "@/components/demo/link";
import { usePublicDemo } from "@/components/demo/mode";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requisitar } from "@/services/api";

export const zuzuPortrait = "/tour-cliente/boas-vindas.png";

const progress = {
  text: "Em Aprendizado você pode acompanhar o que já consolidou e o que vale a pena revisar.",
  href: "/paginaConhecimento",
  label: "Abrir Aprendizado",
};
const revisions = {
  text: "Na Central de revisões você pode acompanhar suas sessões e começar uma nova.",
  href: "/paginaRevisoes",
  label: "Abrir Central de revisões",
};
const topics = [
  { match: /\b(progresso|aprendizado|desempenho|evolucao)\b/, reply: progress },
  {
    match: /\b(salvos?|guardad[oa]s?|favoritos?)\b/,
    reply: {
      text: "Em Salvos você encontra as notícias e os conceitos que guardou com o ícone de marcador.",
      href: "/paginaGuardados",
      label: "Abrir Salvos",
    },
  },
  { match: /\b(revis[a-z]*|quiz|flashcards)\b/, reply: revisions },
  {
    match: /\b(conceitos?|biblioteca)\b/,
    reply: {
      text: "Abra Conceitos para buscar termos, ver explicações e explorar assuntos relacionados.",
      href: "/paginaBiblioteca",
      label: "Abrir Conceitos",
    },
  },
  {
    match: /\b(noticias?|feed)\b/,
    reply: {
      text: "Em Notícias você pode buscar por assunto, filtrar por tema e consultar as fontes.",
      href: "/paginaExplorar",
      label: "Abrir Notícias",
    },
  },
];

function activityReply(activity) {
  if (!activity) return { text: "Abra uma questão ou um flashcard para pedir uma dica." };
  if (activity.hint?.trim()) return { text: activity.hint.trim() };
  const topic = activity.title ? `o tema “${activity.title}”` : "o conceito da questão";
  if (activity.format === "flashcards")
    return {
      text: `Antes de virar o cartão, tente explicar ${topic} em uma frase e pensar em um exemplo seu.`,
    };
  if (activity.hasContext)
    return {
      text: "Releia o contexto e procure o trecho ligado ao que a pergunta pede. Use esse trecho para eliminar as alternativas que entram em conflito com ele.",
    };
  return {
    text: `Identifique o que a pergunta pede e pense em um exemplo que ajude a explicar ${topic}. Use esse exemplo para comparar as alternativas.`,
  };
}

async function todayReply(demo) {
  if (demo)
    return {
      ...revisions,
      text: "Na demonstração você pode visitar Revisões. Entre na sua conta para consultar suas revisões de hoje.",
    };
  try {
    const { total, items } = await requisitar("/reviews/today");
    if (!Number.isInteger(total)) throw new Error("Total de revisões indisponível");
    if (total === 0)
      return {
        ...revisions,
        text: "Você não tem revisões pendentes para hoje. Se quiser praticar, abra a Central de revisões.",
      };
    return {
      text:
        total === 1
          ? "Você tem 1 revisão pendente para hoje."
          : `Você tem ${total} revisões pendentes para hoje.`,
      items,
      href: "/paginaRevisoes/hoje",
      label: "Abrir revisões de hoje",
    };
  } catch (error) {
    return {
      ...revisions,
      text:
        error.code === "PLAN_REQUIRED"
          ? "As revisões de hoje estão disponíveis nos planos Pro e Max."
          : "Não consegui carregar suas revisões agora. Você pode tentar de novo ou abrir a Central de revisões.",
    };
  }
}

function answer(question, activity, demo) {
  const normalized = question.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  if (/\b(dicas?|pistas?)\b/.test(normalized)) return activityReply(activity);
  if (
    /\bhoje\b/.test(normalized) &&
    /\b(estud[a-z]*|revis[a-z]*|atividades?|fazer)\b/.test(normalized)
  )
    return todayReply(demo);
  return (
    topics.find(({ match }) => match.test(normalized))?.reply ?? {
      text: "Ainda não tenho uma resposta para essa pergunta. Posso ajudar com progresso, revisões de hoje, notícias, conceitos ou itens salvos.",
    }
  );
}

export function ZuzuChat({
  open,
  onOpenChange,
  activity,
  startWithHint,
  onTour,
  portrait = zuzuPortrait,
}) {
  const demo = usePublicDemo();
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState([]);
  const sequence = useRef(0);
  const transcript = useRef(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: new turns and replies change the scroll height.
  useEffect(() => {
    if (open && transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [open, turns]);

  async function ask(value) {
    const question = value.trim();
    if (!question) return;
    const id = sequence.current++;
    const reply = answer(question, activity, demo);
    if (!(reply instanceof Promise)) {
      setTurns((previous) => [...previous, { id, question, reply }]);
      return;
    }
    setTurns((previous) => [...previous, { id, question }]);
    const resolved = await reply;
    setTurns((previous) =>
      previous.map((turn) => (turn.id === id ? { ...turn, reply: resolved } : turn)),
    );
  }

  const prompts = ["Onde vejo meu progresso?", "O que tenho para estudar hoje?"];
  if (activity) prompts.push("Pode me dar uma dica?");

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-[64] bg-black/30" />
        <Dialog.Popup className="fixed right-3 bottom-3 left-3 z-[65] flex max-h-[calc(100dvh-1.5rem)] flex-col rounded-2xl border border-wisen-borda bg-card text-wisen-titulo shadow-xl outline-none sm:right-6 sm:bottom-6 sm:left-auto sm:w-[25rem] sm:max-h-[calc(100dvh-3rem)]">
          <header className="flex shrink-0 items-center gap-3 border-b border-wisen-borda px-4 py-3">
            <Image src={portrait} alt="" width={40} height={40} unoptimized />
            <Dialog.Title className="flex-1 font-semibold">Converse com a Zuzu</Dialog.Title>
            <Dialog.Close render={<Button variant="ghost" size="icon" aria-label="Fechar chat" />}>
              <X aria-hidden="true" />
            </Dialog.Close>
          </header>
          <div
            ref={transcript}
            role="log"
            aria-label="Conversa com a Zuzu"
            aria-relevant="additions text"
            className="min-h-0 space-y-3 overflow-y-auto overscroll-contain px-4 py-4 text-sm"
          >
            <p className="rounded-xl bg-muted px-3 py-2">
              {startWithHint
                ? activityReply(activity).text
                : "Oi! Posso ajudar você a encontrar coisas no Wisen e a planejar suas revisões."}
            </p>
            {turns.map(({ id, question, reply }) => (
              <div key={id} className="space-y-2 break-words">
                <p className="ml-9 rounded-xl border border-wisen-borda px-3 py-2">
                  <span className="sr-only">Você. </span>
                  {question}
                </p>
                <div className="mr-9 space-y-2 rounded-xl bg-muted px-3 py-2">
                  <p>
                    <span className="sr-only">Zuzu. </span>
                    {reply?.text ?? "Consultando suas revisões…"}
                  </p>
                  {!!reply?.items?.length && (
                    <ul className="list-disc pl-5">
                      {reply.items.map(({ id, concept_id, name }) => (
                        <li key={id ?? concept_id}>
                          {id ? (
                            <Link
                              className="underline"
                              href={`/paginaRevisoes/hoje?id=${encodeURIComponent(id)}`}
                            >
                              {name}
                            </Link>
                          ) : (
                            name
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                  {reply?.href && (
                    <Link className="inline-block font-medium underline" href={reply.href}>
                      {reply.label}
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="shrink-0 space-y-3 border-t border-wisen-borda px-4 py-3">
            <div className="flex flex-wrap gap-2">
              {prompts.map((prompt) => (
                <Button
                  key={prompt}
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => ask(prompt)}
                >
                  {prompt}
                </Button>
              ))}
              {onTour && (
                <Button type="button" size="sm" variant="outline" onClick={onTour}>
                  Rever guia
                </Button>
              )}
            </div>
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                ask(draft);
                setDraft("");
              }}
            >
              <Input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                maxLength={240}
                aria-label="Mensagem para a Zuzu"
                placeholder="Escreva uma pergunta"
              />
              <Button
                type="submit"
                size="icon-lg"
                className="size-10"
                aria-label="Enviar pergunta"
                disabled={!draft.trim()}
              >
                <Send aria-hidden="true" />
              </Button>
            </form>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ZuzuActivityHelp({ activity }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="outline" className="mt-3" onClick={() => setOpen(true)}>
        Pedir uma dica à Zuzu
      </Button>
      {open && <ZuzuChat open={open} onOpenChange={setOpen} activity={activity} startWithHint />}
    </>
  );
}
