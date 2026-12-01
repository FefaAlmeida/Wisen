"use client";

import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { ProOfferCountdown } from "@/components/proOfferCountdown";
import { formatarPreco, obterPlano, planos } from "@/lib/planos";
import { useProOffer } from "@/lib/pro-offer";
import styles from "./authForm.module.css";

const actionClass =
  "relative z-10 flex min-h-11 items-center justify-between gap-2 rounded-lg bg-[#F1D665] px-4 text-left text-sm font-bold text-wisen-titulo hover:bg-[#F7E58B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current disabled:cursor-not-allowed disabled:opacity-50";

export function SeletorPlanos({
  planoInicial,
  planoSelecionado,
  onSelect,
  onContinue,
  onBack,
  busy = false,
  ofertaPro,
}) {
  const cadastro = Boolean(onContinue);
  const [local, setLocal] = useState(() => obterPlano(planoInicial)?.id);
  const selecionado = obterPlano(onSelect ? planoSelecionado : local);
  const grupo = useId();
  const oferta = useProOffer(ofertaPro);

  return (
    <div className="grid min-w-0 gap-4">
      <fieldset
        aria-label="Planos do Wisen"
        disabled={busy}
        className="grid min-w-0 auto-rows-fr gap-4 md:auto-rows-auto md:grid-cols-3"
      >
        {planos.map((plano) => {
          const promocao = plano.id === "pro" ? oferta : null;
          const ativo = plano.id === selecionado?.id;
          const id = `${grupo}-${plano.id}`;
          return (
            <article
              key={plano.id}
              className={`relative flex min-w-0 flex-col gap-3 rounded-2xl border bg-white p-5 text-wisen-titulo has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 md:grid md:grid-rows-subgrid ${
                cadastro
                  ? "has-[:focus-visible]:outline-[#F2DF73] md:row-span-2"
                  : "has-[:focus-visible]:outline-wisen-titulo md:row-span-3 lg:p-7"
              } ${ativo ? "border-[#A38A26] ring-2 ring-inset ring-[#A38A26]" : "border-wisen-borda"}`}
            >
              <input
                id={id}
                name={grupo}
                type="radio"
                checked={ativo}
                onChange={() => (onSelect ?? setLocal)(plano.id)}
                aria-labelledby={plano.preco ? `${id}-nome ${id}-preco` : `${id}-nome`}
                className="sr-only"
              />
              <label htmlFor={id} className="absolute inset-0 cursor-pointer rounded-2xl">
                <span className="sr-only">{plano.nome}</span>
              </label>

              <header className="flex flex-col">
                <div
                  className={`${styles.planCardMeta} mb-2 flex items-center justify-between gap-2`}
                >
                  {plano.destaque && (
                    <span className="rounded-md bg-wisen-destaque-suave px-2.5 py-1 text-xs font-bold">
                      Recomendado
                    </span>
                  )}
                  <span
                    aria-hidden="true"
                    className={`ml-auto grid size-7 shrink-0 place-items-center rounded-full border ${
                      ativo ? "border-[#E8CB53] bg-[#F1D665]" : "border-[#A0ABC0] bg-white"
                    }`}
                  >
                    {ativo && <Check className="size-4" strokeWidth={3} />}
                  </span>
                </div>
                <h3
                  id={`${id}-nome`}
                  className="text-3xl leading-tight font-extrabold tracking-tight"
                >
                  {plano.nome}
                </h3>
                <p className="mt-1 grow text-sm leading-snug text-wisen-texto-forte">
                  {plano.descricao}
                </p>
                {promocao ? (
                  <div className={styles.planOffer}>
                    <div id={`${id}-preco`} className={styles.planOfferPrice}>
                      <p className={styles.planOfferBefore} aria-hidden="true">
                        De <del>{plano.preco}</del>
                      </p>
                      <p className={styles.planOfferNow}>
                        <strong>{formatarPreco(promocao.amountCents)}</strong>{" "}
                        <span>no primeiro mês</span>
                      </p>
                      <p className={styles.planOfferTerms}>Depois, {plano.preco} por mês</p>
                    </div>
                    <ProOfferCountdown seconds={promocao.seconds} compact={false} />
                  </div>
                ) : (
                  plano.preco && (
                    <p
                      id={`${id}-preco`}
                      className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1"
                    >
                      <strong className="text-[1.75rem] leading-none font-extrabold tabular-nums">
                        {plano.preco}
                      </strong>{" "}
                      <span className="text-sm text-wisen-texto-forte">por mês</span>
                    </p>
                  )
                )}
              </header>

              <ul className="grid grow content-start gap-2 border-t border-current/15 pt-3 text-sm leading-snug">
                {plano.recursos.map((recurso) => (
                  <li key={recurso} className="flex items-start gap-2">
                    <Check
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0"
                      strokeWidth={2.5}
                    />
                    {recurso}
                  </li>
                ))}
                {plano.limite && (
                  <li className="flex items-start gap-2 font-semibold">
                    <Check
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0"
                      strokeWidth={2.5}
                    />
                    {plano.limite} explicações personalizadas por mês
                  </li>
                )}
              </ul>

              {!cadastro && (
                <div className="min-h-11">
                  {ativo && (
                    <Link href={`/auth?plan=${plano.id}`} className={`${actionClass} w-full`}>
                      Continuar
                      <ArrowRight aria-hidden="true" className="size-4" />
                    </Link>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </fieldset>
      {cadastro && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={onBack} disabled={busy} className={styles.backToPlans}>
            <ArrowLeft aria-hidden="true" className="size-4 shrink-0" />
            Voltar
          </button>
          <button
            type="button"
            className={`${actionClass} min-w-37 sm:w-52`}
            disabled={!selecionado || busy}
            aria-busy={busy}
            onClick={() => onContinue(selecionado)}
          >
            Continuar
            <ArrowRight aria-hidden="true" className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}
