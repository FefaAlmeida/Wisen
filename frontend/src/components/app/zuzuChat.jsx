"use client";

import { Dialog } from "@base-ui/react/dialog";
import { Send, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import Link from "@/components/demo/link";
import { usePublicDemo } from "@/components/demo/mode";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { activityReply, planZuzuReply, zuzuPrompts } from "./zuzuReplies";

export const zuzuPortrait = "/tour-cliente/boas-vindas.png";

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
  const context = useRef(null);
  const transcript = useRef(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: new turns and replies change the scroll height.
  useEffect(() => {
    if (open && transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [open, turns]);

  async function ask(value) {
    const question = value.trim();
    if (!question) return;
    const id = sequence.current++;
    const { reply, load, pending, nextContext } = planZuzuReply(question, {
      activity,
      demo,
      context: context.current,
    });
    if (nextContext !== undefined) context.current = nextContext;
    if (!load) {
      setTurns((previous) => [...previous, { id, question, reply }]);
      return;
    }
    setTurns((previous) => [...previous, { id, question, pending }]);
    const resolved = await load();
    if (resolved.context && context.current === nextContext) context.current = resolved.context;
    setTurns((previous) =>
      previous.map((turn) => (turn.id === id ? { ...turn, reply: resolved } : turn)),
    );
  }

  const prompts = turns.at(-1)?.reply?.prompts ?? zuzuPrompts(activity);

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
                : "Oi, sou a Zuzu! Quer revisar, acompanhar seu progresso ou buscar um assunto?"}
            </p>
            {turns.map(({ id, question, reply, pending }) => (
              <div key={id} className="space-y-2 break-words">
                <p className="ml-9 rounded-xl border border-wisen-borda px-3 py-2">
                  <span className="sr-only">Você. </span>
                  {question}
                </p>
                <div className="mr-9 space-y-2 rounded-xl bg-muted px-3 py-2">
                  <p>
                    <span className="sr-only">Zuzu. </span>
                    {reply?.text ?? pending}
                  </p>
                  {!!reply?.items?.length && (
                    <ul className="list-disc pl-5">
                      {reply.items.map(({ key, href, name }) => (
                        <li key={key}>
                          {href ? (
                            <Link className="underline" href={href}>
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
                  {!!reply?.related?.length && (
                    <div className="space-y-1">
                      <p className="font-medium">Conexões no Wisen</p>
                      <ul className="list-disc pl-5">
                        {reply.related.map(({ key, href, name }) => (
                          <li key={key}>
                            <Link className="underline" href={href}>
                              {name}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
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
                placeholder="Escreva uma mensagem"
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
