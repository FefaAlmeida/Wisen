import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { TituloCartaoAdm } from "./tituloCartaoAdm";

const numero = new Intl.NumberFormat("pt-BR");
const percentual = new Intl.NumberFormat("pt-BR", { style: "percent" });
const niveis = [
  { nivel: "Avançado", corNivel: "bg-accent text-wisen-destaque-texto" },
  { nivel: "Intermediário", corNivel: "bg-secondary text-secondary-foreground" },
  { nivel: "Básico", corNivel: "bg-muted text-muted-foreground" },
];

function formatarTempo(segundos) {
  if (segundos === 0) return "—";
  if (segundos < 60) return `${segundos}s`;
  const minutos = Math.floor(segundos / 60);
  if (minutos < 60) return `${minutos}min`;
  return `${Math.floor(minutos / 60)}h ${minutos % 60}min`;
}

export function TabelasDesempenhoAdm({ dados } = {}) {
  const usuarios = dados
    ? dados.users.map(({ id, name, reviews, reads, seconds, mastery }) => ({
        id,
        nome: name,
        revisoes: numero.format(reviews),
        leituras: numero.format(reads),
        tempo: formatarTempo(seconds),
        ...(mastery === null
          ? { nivel: "—" }
          : niveis[mastery >= 0.75 ? 0 : mastery >= 0.4 ? 1 : 2]),
      }))
    : [
        {
          nome: "Mariana Costa",
          revisoes: 128,
          leituras: 56,
          tempo: "12h 20min",
          ...niveis[0],
        },
        {
          nome: "Lucas Almeida",
          revisoes: 98,
          leituras: 48,
          tempo: "9h 15min",
          ...niveis[1],
        },
        {
          nome: "Fernanda Lima",
          revisoes: 92,
          leituras: 42,
          tempo: "8h 40min",
          ...niveis[1],
        },
        {
          nome: "João Ferreira",
          revisoes: 78,
          leituras: 38,
          tempo: "7h 10min",
          ...niveis[2],
        },
        {
          nome: "Carla Santos",
          revisoes: 72,
          leituras: 35,
          tempo: "6h 25min",
          ...niveis[2],
        },
      ];

  const conteudos = dados
    ? dados.contents.map(({ id, title, topic, views }) => ({
        id,
        titulo: title,
        categoria: topic,
        views: numero.format(views),
      }))
    : [
        { titulo: "Taxa Selic e seus impactos", categoria: "Economia", views: "1.420" },
        { titulo: "Derretimento das geleiras", categoria: "Meio ambiente", views: "1.230" },
        { titulo: "Inteligência artificial na educação", categoria: "Tecnologia", views: "980" },
        { titulo: "Vacinação e saúde pública", categoria: "Saúde", views: "810" },
        { titulo: "Eleições e o cenário político", categoria: "Política", views: "755" },
      ];

  const lacunas = dados
    ? dados.gaps.map(({ id, name, gaps, tracked }) => ({
        id,
        conceito: name,
        parte: gaps / tracked,
      }))
    : [
        { conceito: "Taxa Selic", parte: 0.27 },
        { conceito: "Efeito estufa", parte: 0.24 },
        { conceito: "Aprendizado de máquina", parte: 0.22 },
        { conceito: "Inflação", parte: 0.21 },
        { conceito: "Democracia", parte: 0.19 },
      ];

  return (
    <div className="@container min-w-0">
      <div className="grid min-w-0 grid-cols-1 gap-6 @min-[40rem]:grid-cols-2">
        {/* 1. Utilizadores Mais Ativos */}
        <div className="col-span-full min-w-0 space-y-4 rounded-2xl border border-wisen-borda bg-card p-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-wisen-borda pb-3">
            <TituloCartaoAdm titulo="Usuários mais ativos" />
            <Link
              href="/paginaGestaoUsuariosAdm"
              className="inline-flex items-center gap-2 text-[13px] font-semibold text-wisen-link hover:text-wisen-link-hover focus-visible:text-wisen-link-hover"
            >
              <span>Ver todos</span>
              <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
            </Link>
          </div>

          <div className="max-w-full overflow-x-auto overscroll-x-contain pt-3">
            <table className="w-full min-w-[540px] text-left text-sm [&_td]:px-4 [&_th]:px-4">
              <thead className="bg-secondary">
                <tr className="border-b border-wisen-borda text-xs font-semibold text-wisen-texto-suave uppercase [&_th]:py-3">
                  <th scope="col">Usuário</th>
                  <th scope="col">Revisões</th>
                  <th scope="col">Leituras</th>
                  <th scope="col">Tempo</th>
                  <th scope="col">Nível</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-wisen-borda">
                {!usuarios.length && (
                  <tr>
                    <td colSpan={5} className="py-4 text-wisen-texto-suave">
                      Nenhuma leitura ou revisão registrada.
                    </td>
                  </tr>
                )}
                {usuarios.map((item) => (
                  <tr
                    key={item.id ?? item.nome}
                    className="transition-colors hover:bg-wisen-admin-hover"
                  >
                    <td className="py-2.5 font-bold text-wisen-titulo">{item.nome}</td>
                    <td className="py-2.5 text-wisen-texto-suave">{item.revisoes}</td>
                    <td className="py-2.5 text-wisen-texto-suave">{item.leituras}</td>
                    <td className="py-2.5 text-wisen-texto-suave">{item.tempo}</td>
                    <td className="py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${item.corNivel ?? "text-wisen-texto-suave"}`}
                      >
                        {item.nivel}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 2. Conteúdos Mais Acessados */}
        <div className="min-w-0 space-y-4 rounded-2xl border border-wisen-borda bg-card p-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-wisen-borda pb-3">
            <TituloCartaoAdm
              titulo="Conteúdos mais acessados"
              descricao={dados ? "Leituras de eventos" : undefined}
            />
          </div>

          <div className="space-y-3 pt-3 text-sm">
            {!conteudos.length && (
              <p className="text-wisen-texto-suave">Nenhuma leitura registrada.</p>
            )}
            {conteudos.map((item) => (
              <div
                key={item.id ?? item.titulo}
                className="flex min-w-0 items-center justify-between gap-3 rounded-md border-b border-wisen-borda px-2 py-2 transition-colors hover:bg-wisen-admin-hover last:border-0"
              >
                <div className="min-w-0">
                  <h4 className="break-words font-bold text-wisen-titulo">{item.titulo}</h4>
                  <span className="text-xs text-wisen-texto-suave">{item.categoria}</span>
                </div>
                <span className="shrink-0 rounded-lg bg-accent px-2 py-1 text-xs font-bold text-wisen-destaque-texto">
                  {item.views}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 3. Conceitos Com Mais Lacunas */}
        <div className="min-w-0 space-y-4 rounded-2xl border border-wisen-borda bg-card p-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-wisen-borda pb-3">
            <TituloCartaoAdm titulo="Conceitos com mais lacunas" />
          </div>

          <div className="space-y-3 pt-3 text-sm">
            {!lacunas.length && (
              <p className="text-wisen-texto-suave">Nenhuma lacuna registrada.</p>
            )}
            {lacunas.map((item) => (
              <div
                key={item.id ?? item.conceito}
                className="space-y-1 rounded-md border-b border-wisen-borda px-2 py-2 transition-colors hover:bg-wisen-admin-hover last:border-0"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="min-w-0 break-words font-medium text-wisen-titulo">
                    {item.conceito}
                  </span>
                  <span className="shrink-0 text-xs font-semibold text-wisen-destaque-texto">
                    {percentual.format(item.parte)}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
                  <div
                    className="h-1.5 rounded-full bg-wisen-destaque"
                    style={{ width: `${item.parte * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
