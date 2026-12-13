import { ArrowDown, ArrowUp, FileText, Globe, TrendingUp, UserPlus, Users } from "lucide-react";

const numero = new Intl.NumberFormat("pt-BR");
const percentual = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });

function variacao(atual, anterior) {
  if (!anterior || atual === anterior) return {};
  return { variacao: percentual.format(Math.abs(atual / anterior - 1)), queda: atual < anterior };
}

export function CartoesMetricasAdm({ counts, dados } = {}) {
  const visaoGeral = Boolean(dados || !counts);
  const engajamento = dados?.active_month ? dados.reviewed / dados.active_month : 0;
  const engajamentoAnterior = dados?.active_previous_month
    ? dados.reviewed_previous / dados.active_previous_month
    : 0;
  const metricas = dados
    ? [
        {
          titulo: "Usuários ativos",
          valor: numero.format(dados.active),
          ...variacao(dados.active, dados.active_previous),
          contexto: "Últimos 30 dias",
          comparacao: "Últimos 30 dias vs. 30 dias anteriores",
          icone: Users,
        },
        {
          titulo: "Novos usuários",
          valor: numero.format(dados.new_users),
          ...variacao(dados.new_users, dados.new_previous),
          contexto: "Neste mês",
          comparacao: "Mês atual vs. mês anterior",
          icone: UserPlus,
        },
        {
          titulo: "Conteúdos publicados",
          valor: numero.format(dados.published),
          ...variacao(dados.published, dados.published_previous),
          comparacao: "Vs. acumulado até o mês anterior",
          icone: FileText,
        },
        {
          titulo: "Eventos monitorados",
          valor: numero.format(dados.events),
          ...variacao(dados.events, dados.events_previous),
          contexto: "Ativos",
          comparacao: "Vs. eventos ativos criados até o mês anterior",
          icone: Globe,
        },
        {
          titulo: "Engajamento geral",
          valor: dados.active_month ? percentual.format(engajamento) : "—",
          ...(dados.active_month ? variacao(engajamento, engajamentoAnterior) : {}),
          contexto: "dos usuários ativos fizeram revisões",
          comparacao: "Mês atual vs. mês anterior",
          icone: TrendingUp,
        },
      ]
    : counts
      ? [
          {
            titulo: "Usuários cadastrados",
            valor: Number(counts.users).toLocaleString("pt-BR"),
            contexto: "no total",
            icone: Users,
          },
          {
            titulo: "Artigos coletados",
            valor: Number(counts.articles).toLocaleString("pt-BR"),
            contexto: "no total",
            icone: FileText,
          },
          {
            titulo: "Eventos monitorados",
            valor: Number(counts.events).toLocaleString("pt-BR"),
            contexto: "ativos",
            icone: Globe,
          },
          {
            titulo: "Conceitos",
            valor: Number(counts.concepts).toLocaleString("pt-BR"),
            contexto: "na biblioteca",
            icone: TrendingUp,
          },
          {
            titulo: "Pendências de IA",
            valor: Number(counts.errors).toLocaleString("pt-BR"),
            contexto: "tarefas falhas ou pausadas",
            icone: FileText,
          },
        ]
      : [
          {
            titulo: "Usuários ativos",
            valor: "1.248",
            variacao: "12%",
            contexto: "Últimos 30 dias",
            comparacao: "Últimos 30 dias vs. 30 dias anteriores",
            icone: Users,
          },
          {
            titulo: "Novos usuários",
            valor: "236",
            variacao: "18%",
            contexto: "Neste mês",
            comparacao: "Mês atual vs. mês anterior",
            icone: UserPlus,
          },
          {
            titulo: "Conteúdos publicados",
            valor: "482",
            variacao: "8%",
            comparacao: "Vs. acumulado até o mês anterior",
            icone: FileText,
          },
          {
            titulo: "Eventos monitorados",
            valor: "127",
            variacao: "24%",
            contexto: "Ativos",
            comparacao: "Mês atual vs. mês anterior",
            icone: Globe,
          },
          {
            titulo: "Engajamento geral",
            valor: "72%",
            variacao: "5%",
            contexto: "dos usuários ativos fizeram revisões",
            comparacao: "Mês atual vs. mês anterior",
            icone: TrendingUp,
          },
        ];

  return (
    <section aria-label="Indicadores da visão geral" className="@container min-w-0">
      <ul className="grid grid-cols-1 gap-3 @min-[24rem]:grid-cols-2 @min-[36rem]:grid-cols-6 @min-[60rem]:grid-cols-5">
        {metricas.map(({ titulo, valor, contexto, variacao, queda, comparacao, icone: Icone }) => (
          <li
            key={titulo}
            className={`grid min-w-0 grid-rows-subgrid rounded-2xl border px-4 shadow-xs @min-[24rem]:last:col-span-2 @min-[36rem]:col-span-2 @min-[36rem]:nth-last-[-n+2]:col-span-3 @min-[60rem]:nth-[n]:col-span-1 @min-[70rem]:px-5 ${visaoGeral ? "row-span-2 gap-y-2 border-primary bg-accent py-3" : "row-span-3 gap-y-3 border-wisen-borda bg-card py-4"}`}
          >
            <h2 className="flex items-center gap-2.5 text-sm/5 font-medium text-wisen-texto-forte">
              {visaoGeral ? (
                <Icone aria-hidden="true" className="size-5 shrink-0" />
              ) : (
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-wisen-destaque-texto">
                  <Icone aria-hidden="true" className="size-4" />
                </span>
              )}
              <span className="min-w-0 wrap-break-word">{titulo}</span>
            </h2>

            <div className={visaoGeral ? "space-y-1" : "contents"}>
              <p
                className={visaoGeral ? "flex flex-wrap items-baseline gap-x-2 gap-y-1" : undefined}
              >
                <strong className="block min-w-0 wrap-anywhere text-[2rem]/none font-semibold tracking-tight text-wisen-titulo tabular-nums @min-[60rem]:text-4xl/none">
                  {valor}
                </strong>
                {variacao && (
                  <span
                    title={comparacao}
                    className={`inline-flex items-center gap-0.5 text-xs/4 font-semibold tabular-nums ${queda ? "text-red-700 dark:text-red-300" : "text-emerald-700 dark:text-emerald-300"}`}
                  >
                    {queda ? (
                      <ArrowDown aria-hidden="true" className="size-3" />
                    ) : (
                      <ArrowUp aria-hidden="true" className="size-3" />
                    )}
                    <span className="sr-only">{queda ? "Queda de " : "Aumento de "}</span>
                    {variacao}
                    <span className="sr-only">{`. ${comparacao}.`}</span>
                  </span>
                )}
              </p>
              {contexto && <p className="text-xs/4 text-wisen-texto-suave">{contexto}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
