"use client";

import { BarChart2, CalendarDays, FileText, Lightbulb, UserPlus } from "lucide-react";
import { useState } from "react";
import { ExploradorGrafico } from "../ui/exploradorGrafico";
import { TituloCartaoAdm } from "./tituloCartaoAdm";

const coresTemas = [
  "var(--chart-2)",
  "var(--chart-1)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--muted-foreground)",
];
const iconesAtividade = {
  user: [UserPlus, "Novo usuário cadastrado"],
  article: [FileText, "Conteúdo publicado"],
  event: [CalendarDays, "Evento atualizado"],
  concept: [Lightbulb, "Conceito adicionado"],
};
const mesCompleto = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" });
const tempoRelativo = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });
const numero = new Intl.NumberFormat("pt-BR");
const percentual = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });
const abreviarMes = (nome) => nome[0].toUpperCase() + nome.slice(1, 3);

function formatarAtividade(at, agora) {
  const minutos = Math.max(0, Math.floor((Date.parse(agora) - Date.parse(at)) / 60000));
  if (minutos < 60) return tempoRelativo.format(-minutos, "minute");
  if (minutos < 1440) return tempoRelativo.format(-Math.floor(minutos / 60), "hour");
  return tempoRelativo.format(-Math.floor(minutos / 1440), "day");
}

export function GraficosAtividadeAdm({ dados } = {}) {
  const [temaSelecionado, setTemaSelecionado] = useState();
  const meses = dados
    ? dados.months.map(({ month, active, new_users }) => ({
        nome: mesCompleto.format(new Date(`${month}-01T12:00:00Z`)),
        ativos: active,
        novos: new_users,
      }))
    : [
        { nome: "Abril", ativos: 50, novos: 30 },
        { nome: "Maio", ativos: 68, novos: 41 },
        { nome: "Junho", ativos: 85, novos: 55 },
        { nome: "Julho", ativos: 96, novos: 64 },
        { nome: "Agosto", ativos: 102, novos: 71 },
        { nome: "Setembro", ativos: 105, novos: 80 },
      ];
  const pontos = meses.map(({ nome, ativos, novos }) => ({
    titulo: nome,
    linhas: [
      { rotulo: "Usuários ativos", valor: ativos, cor: "var(--chart-2)" },
      { rotulo: "Usuários novos", valor: novos, cor: "var(--chart-4)" },
    ],
  }));
  const maximo = dados
    ? Math.max(1, ...meses.flatMap(({ ativos, novos }) => [ativos, novos]))
    : 120;
  const altura = (valor) => (dados ? 110 - (valor / maximo) * 100 : 120 - valor);
  const coordenadas = (serie) => meses.map((mes, index) => [index * 80, altura(mes[serie])]);
  const total = dados ? Number(dados.totalReads) : 1248;
  const temas = (
    dados
      ? dados.themes.map(({ topic, views }) => ({
          id: topic,
          nome: topic ?? "Outros temas",
          parte: views / total,
        }))
      : [
          { id: "Economia", nome: "Economia", parte: 0.28 },
          { id: "Meio ambiente", nome: "Meio ambiente", parte: 0.22 },
          { id: "Tecnologia", nome: "Tecnologia", parte: 0.18 },
          { id: "Saúde", nome: "Saúde", parte: 0.12 },
          { id: "Política", nome: "Política", parte: 0.1 },
          { id: "Sociedade", nome: "Sociedade", parte: 0.1 },
        ]
  ).map((tema, index) => ({ ...tema, cor: coresTemas[index] }));
  const temaAtivo = temas.find((tema) => tema.id === temaSelecionado);

  const atividades = dados
    ? dados.activity.map(({ id, kind, at }) => {
        const [icone, texto] = iconesAtividade[kind];
        return {
          id: `${kind}-${id}`,
          icone,
          texto,
          tempo: formatarAtividade(at, dados.generatedAt),
          at,
        };
      })
    : [
        { icone: UserPlus, texto: "Novo usuário cadastrado", tempo: "há 5 minutos" },
        { icone: FileText, texto: "Conteúdo publicado", tempo: "há 32 minutos" },
        { icone: CalendarDays, texto: "Evento atualizado", tempo: "há 1 hora" },
        { icone: Lightbulb, texto: "Conceito adicionado", tempo: "há 2 horas" },
        { icone: BarChart2, texto: "Relatório gerado", tempo: "há 3 horas" },
      ];

  return (
    <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-2">
      {/* Evolucao de usuarios */}
      <section className="admin-chart-card flex min-w-0 flex-col overflow-hidden rounded-2xl border border-wisen-borda bg-card shadow-2xs">
        <header className="flex min-h-24 items-center border-b border-wisen-borda px-5 py-5 sm:px-6">
          <TituloCartaoAdm
            titulo="Evolução dos usuários"
            descricao="Ativos e novos nos últimos 6 meses"
          />
        </header>

        <div className="flex flex-1 flex-col p-4 sm:p-5">
          <div className="flex min-h-64 flex-1 flex-col rounded-xl border border-wisen-borda bg-muted px-4 pt-5 pb-3 sm:min-h-72 sm:px-5">
            <div className="flex-1">
              <ExploradorGrafico
                pontos={pontos}
                rotulo="Explorar usuários por mês"
                inicio={4 / 408}
                fim={404 / 408}
              >
                {(ativo) => (
                  <div className="relative min-h-48">
                    <svg
                      aria-hidden="true"
                      className="absolute inset-0 h-full w-full overflow-visible"
                      viewBox="-4 0 408 120"
                      preserveAspectRatio="none"
                    >
                      {[20, 60, 100].map((y) => (
                        <line
                          key={y}
                          x1="0"
                          y1={y}
                          x2="400"
                          y2={y}
                          stroke="var(--border)"
                          strokeWidth="1"
                          vectorEffect="non-scaling-stroke"
                        />
                      ))}
                      <polyline
                        className="admin-chart-line admin-chart-line-secondary"
                        pathLength={1}
                        points={coordenadas("novos").join(" ")}
                        fill="none"
                        stroke="var(--chart-4)"
                        strokeWidth="2.5"
                        vectorEffect="non-scaling-stroke"
                      />
                      <polyline
                        className="admin-chart-line admin-chart-line-primary"
                        pathLength={1}
                        points={coordenadas("ativos").join(" ")}
                        fill="none"
                        stroke="var(--chart-2)"
                        strokeWidth="3"
                        vectorEffect="non-scaling-stroke"
                      />
                      {ativo !== null && (
                        <g>
                          <line
                            x1={ativo * 80}
                            x2={ativo * 80}
                            y1="0"
                            y2="120"
                            stroke="var(--chart-3)"
                            strokeDasharray="3 4"
                            vectorEffect="non-scaling-stroke"
                          />
                          <circle
                            cx={ativo * 80}
                            cy={altura(meses[ativo].ativos)}
                            r="3"
                            fill="var(--chart-2)"
                            stroke="var(--chart-1)"
                          />
                          <circle
                            cx={ativo * 80}
                            cy={altura(meses[ativo].novos)}
                            r="3"
                            fill="var(--chart-4)"
                            stroke="var(--chart-1)"
                          />
                        </g>
                      )}
                    </svg>
                  </div>
                )}
              </ExploradorGrafico>
            </div>
            <div className="mt-4 flex justify-between border-t border-wisen-borda pt-3 text-[11px] text-wisen-texto-suave sm:text-xs">
              {meses.map(({ nome }) => (
                <span key={nome}>{abreviarMes(nome)}</span>
              ))}
            </div>
          </div>
        </div>
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-wisen-borda bg-muted px-5 py-3 sm:px-6">
          <span className="text-xs text-wisen-texto-suave">Usuários por mês</span>
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-wisen-texto-suave">
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-chart-2" />
              Ativos
            </span>
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-chart-4" />
              Novos
            </span>
          </div>
        </footer>
      </section>

      {/* Distribuicao dos temas */}
      <section className="admin-chart-card admin-chart-card-delayed @container/chart flex min-w-0 flex-col overflow-hidden rounded-2xl border border-wisen-borda bg-card shadow-2xs">
        <header className="flex min-h-24 items-center border-b border-wisen-borda px-5 py-5 sm:px-6">
          <TituloCartaoAdm
            titulo="Temas mais acessados"
            descricao={
              dados
                ? "Distribuição das leituras de eventos"
                : "Distribuição das leituras e revisões"
            }
          />
        </header>

        <div className="grid flex-1 grid-cols-1 gap-5 p-4 sm:p-5 @min-[28rem]/chart:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <div className="flex min-w-0 items-center justify-center rounded-xl border border-wisen-borda bg-muted px-3 py-6">
            <div className="relative flex size-40 shrink-0 items-center justify-center @min-[36rem]/chart:size-44">
              <svg aria-hidden="true" className="h-full w-full -rotate-90" viewBox="0 0 36 36">
                {!temas.length && (
                  <circle
                    cx="18"
                    cy="18"
                    r="15.9155"
                    fill="none"
                    stroke="var(--border)"
                    strokeWidth="3.5"
                  />
                )}
                {temas.map((item, index) => (
                  <circle
                    key={item.id === null ? "outros" : `tema-${item.id}`}
                    cx="18"
                    cy="18"
                    r="15.9155"
                    pathLength="100"
                    fill="none"
                    stroke={item.cor}
                    strokeWidth={temaAtivo === item ? 4.2 : 3.5}
                    className="cursor-default"
                    opacity={temaAtivo && temaAtivo !== item ? 0.45 : 1}
                    onPointerDown={() => setTemaSelecionado(item.id)}
                    onPointerEnter={() => setTemaSelecionado(item.id)}
                    onPointerLeave={() => setTemaSelecionado(undefined)}
                    strokeDasharray={`${item.parte * 100} ${(1 - item.parte) * 100}`}
                    strokeDashoffset={
                      -temas.slice(0, index).reduce((sum, tema) => sum + tema.parte * 100, 0)
                    }
                  />
                ))}
              </svg>
              <div className="pointer-events-none absolute max-w-24 text-center">
                <span className="block text-2xl font-semibold tracking-tight text-wisen-titulo">
                  {temaAtivo ? percentual.format(temaAtivo.parte) : numero.format(total)}
                </span>
                <span className="mt-1 block text-xs text-wisen-texto-suave">
                  {temaAtivo?.nome ?? "acessos no total"}
                </span>
              </div>
            </div>
          </div>

          <div className="min-w-0 self-center">
            <div className="mb-1 flex items-center justify-between gap-2 px-2 pb-2 text-[10px] font-semibold tracking-wider text-wisen-texto-suave uppercase">
              <span>Tema</span>
              <span>Participação</span>
            </div>
            <div className="divide-y divide-wisen-borda">
              {!temas.length && (
                <p className="px-2 py-2.5 text-sm text-wisen-texto-suave">
                  Nenhuma leitura registrada.
                </p>
              )}
              {temas.map((item) => (
                <div
                  key={item.id === null ? "outros" : `tema-${item.id}`}
                  className="flex items-center justify-between gap-2 px-2 py-2.5 text-xs sm:text-sm"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: item.cor }}
                    />
                    <span className="min-w-0 break-words font-medium text-wisen-texto-suave">
                      {item.nome}
                    </span>
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums text-wisen-titulo">
                    {percentual.format(item.parte)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="@container/atividade col-span-full min-w-0 rounded-2xl border border-wisen-borda bg-secondary px-4 pt-4 pb-2 shadow-2xs sm:px-5">
        <header className="mb-1.5">
          <TituloCartaoAdm titulo="Atividade recente" />
        </header>

        {!atividades.length && (
          <p className="py-4 text-sm text-wisen-texto-suave">Nenhuma atividade registrada.</p>
        )}
        <ol className="max-w-sm">
          {atividades.map((item) => {
            const Icone = item.icone;
            return (
              <li
                key={item.id ?? item.texto}
                className="relative flex min-h-11 items-center gap-3 py-1 before:absolute before:start-[calc(1rem-0.5px)] before:top-0 before:bottom-[calc(50%+0.75rem)] before:w-px before:bg-wisen-link/20 after:absolute after:start-[calc(1rem-0.5px)] after:top-[calc(50%+0.75rem)] after:bottom-0 after:w-px after:bg-wisen-link/20 first:before:hidden last:after:hidden"
              >
                <span className="grid size-8 shrink-0 place-items-center text-wisen-destaque-texto">
                  <Icone aria-hidden="true" className="size-4" />
                </span>
                <div className="grid min-w-0 flex-1 items-baseline gap-x-4 gap-y-0.5 @min-[24rem]/atividade:grid-cols-[minmax(0,1fr)_6.5rem]">
                  <span className="wrap-break-word text-sm leading-5 font-medium text-wisen-texto-forte">
                    {item.texto}
                  </span>
                  <time dateTime={item.at} className="text-xs text-wisen-texto-suave">
                    {item.tempo}
                  </time>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
