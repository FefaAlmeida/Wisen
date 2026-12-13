"use client";

import { Feedback } from "@/components/app/feedback";
import CardInteresse from "@/components/homeCliente/cardInteresse";
import { State, useResource } from "@/components/platform/shared";

const visualPorTema = new Map([
  ["economia", { foto: "1611974789855-9c2a0a7236a3", cor: "#EBDD80" }],
  ["meio ambiente", { foto: "1469474968028-56623f02e42e", cor: "#A7E0B8" }],
  ["tecnologia", { foto: "1518770660439-4636190af475", cor: "#9CC8FF" }],
  ["política", { foto: "1529107386315-e1a2ed48a620", cor: "#D8BCFF" }],
]);

export default function ResumoLeituras() {
  const resource = useResource("/feed/reading-summary");
  const leituras = resource.data?.items ?? [];
  const temas = leituras.filter(({ topic }) => {
    const nome = topic?.trim().toLocaleLowerCase("pt-BR");
    return nome && nome !== "sem tema";
  });
  const incluiLeiturasSemTema = leituras.length !== temas.length;

  return (
    <section aria-labelledby="resumo-leituras-titulo">
      <div className="mb-5 flex items-center gap-4">
        <span className="h-[2px] w-6 shrink-0 bg-wisen-destaque" />
        <h2
          id="resumo-leituras-titulo"
          className="text-[23px] font-semibold tracking-tight text-wisen-titulo"
        >
          O que você mais lê
        </h2>
      </div>

      <State resource={resource}>
        {temas.length === 0 ? (
          <Feedback
            title="Nenhuma leitura com tema"
            description="Os temas aparecem aqui conforme você lê notícias classificadas."
          />
        ) : (
          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 min-[56.25rem]:grid-cols-4">
            {temas.map(({ topic, percentage }) => {
              const visual = visualPorTema.get(topic.toLocaleLowerCase("pt-BR"));
              return (
                <CardInteresse
                  key={topic}
                  titulo={topic}
                  porcentagem={percentage}
                  incluiLeiturasSemTema={incluiLeiturasSemTema}
                  imagem={
                    visual
                      ? `https://images.unsplash.com/photo-${visual.foto}?auto=format&fit=crop&w=500&q=80`
                      : "/noticias/geral-cidade.webp"
                  }
                  cor={visual?.cor ?? "#9CC8FF"}
                />
              );
            })}
          </div>
        )}
      </State>
    </section>
  );
}
