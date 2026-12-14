"use client";

import { ArrowRight } from "lucide-react";
import Image from "next/image";
import { Feedback } from "@/components/app/feedback";
import Link from "@/components/demo/link";
import { usePublicDemo } from "@/components/demo/mode";
import { State, useResource } from "@/components/platform/shared";

export default function PainelRevisoes() {
  const demo = usePublicDemo();
  const resource = useResource(demo ? null : "/reviews/today");
  const { items = [], total } = resource.data ?? {};
  const canRetry = resource.error && resource.code !== "PLAN_REQUIRED";

  return (
    <section
      id="revisoes"
      className="scroll-mt-24 overflow-hidden rounded-2xl bg-wisen-sidebar text-white"
    >
      <div className="grid grid-cols-1 lg:grid-cols-[43%_57%]">
        {/* Resumo das revisões */}
        <div className="flex flex-col justify-center px-7 py-8 lg:px-10 lg:py-10">
          <div className="mb-5 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-wisen-destaque-suave" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
              Seu aprendizado
            </span>
          </div>

          <h2 className="text-[28px] font-semibold tracking-tight sm:text-[32px]">
            Revisões de hoje
          </h2>

          {total !== undefined && (
            <div className="mt-6 flex items-center gap-4">
              <span className="text-[52px] font-semibold leading-none text-primary">
                {total === 0 ? "0" : String(total).padStart(2, "0")}
              </span>
              <span className="text-[13px] leading-5 text-[#C6D0DD]">
                {total === 1 ? "conceito" : "conceitos"} para
                <br />
                revisar hoje
              </span>
            </div>
          )}

          <Link
            href={total ? "/paginaRevisoes/hoje" : "/paginaRevisoes"}
            className="group mt-7 inline-flex h-11 w-fit items-center rounded-lg bg-wisen-destaque-suave px-6 font-semibold text-[#263343] shadow-none transition-all hover:-translate-y-0.5 hover:bg-wisen-destaque hover:shadow-md active:translate-y-0"
          >
            Ver revisões
            <ArrowRight
              size={16}
              aria-hidden="true"
              className="ml-3 shrink-0 transition-transform group-hover:translate-x-1"
            />
          </Link>
        </div>

        {/* Lista de revisões */}
        <div className="border-t border-white/10 bg-white/[0.045] px-6 py-7 lg:border-t-0 lg:border-l lg:px-8">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h3 className="text-[15px] font-semibold text-white">Conceitos para revisar</h3>
          </div>

          {canRetry && (
            <Feedback tone="error" title="Não foi possível carregar suas revisões">
              <button
                type="button"
                className="min-h-11 rounded-lg border border-wisen-borda px-4 text-sm font-semibold text-wisen-titulo"
                onClick={resource.reload}
              >
                Tentar novamente
              </button>
            </Feedback>
          )}
          {demo ? (
            <p className="text-sm text-[#C6D0DD]">
              Entre para ver as revisões recomendadas com base no seu aprendizado.
            </p>
          ) : (
            !canRetry && (
              <State resource={resource}>
                {items.length ? (
                  <ul className="space-y-3">
                    {items.map(({ id, concept_id, name, overdue }) => (
                      <li
                        key={concept_id}
                        className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/[0.065] px-4 py-4"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            aria-hidden="true"
                            className={`h-2.5 w-2.5 shrink-0 rounded-full ${overdue ? "bg-[#F08A7B]" : "bg-wisen-destaque"}`}
                          />
                          {id ? (
                            <Link
                              href={`/paginaRevisoes/hoje?id=${id}`}
                              data-wisen-hover="preserve"
                              className="break-words text-[14px] font-semibold text-white underline underline-offset-4 transition-colors hover:text-primary focus-visible:text-primary"
                            >
                              {name}
                            </Link>
                          ) : (
                            <span className="break-words text-[14px] font-semibold text-white">
                              {name}
                            </span>
                          )}
                        </div>
                        <span className="shrink-0 text-[11px] text-[#D2DCE8]">
                          {overdue ? "Pendente" : "Revisar hoje"}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-[#C6D0DD]">
                    Você não tem conceitos para revisar hoje.
                  </p>
                )}
              </State>
            )
          )}

          <div className="mt-5 flex items-center gap-3">
            <Image
              src="/tour-cliente/revisoes.png"
              alt=""
              width={44}
              height={44}
              className="shrink-0"
              unoptimized
            />
            <p className="text-xs leading-5 text-[#C6D0DD]">
              <span className="block font-semibold text-primary">Dica da Zuzu</span>
              Antes de abrir um conceito, tente lembrar como você o explicaria com suas palavras.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
