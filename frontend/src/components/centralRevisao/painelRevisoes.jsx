import { cn } from "cn";
import { ArrowRight, BookOpen, CheckCheck, ListChecks, Plus, Target } from "lucide-react";
import { PageHeader } from "@/components/app/pageHeader";
import { StreakFlame } from "@/components/app/streakFlame";
import Link from "@/components/demo/link";
import { buttonVariants } from "@/components/ui/button";
import styles from "./revisoes.module.css";

const semana = [
  { dia: "Sáb", total: 2 },
  { dia: "Dom", total: 4 },
  { dia: "Seg", total: 0 },
  { dia: "Ter", total: 6 },
  { dia: "Qua", total: 4 },
  { dia: "Qui", total: 2 },
  { dia: "Sex", total: 4 },
];
const historico = [
  { tema: "Política monetária", formato: "Quiz", total: 4, quando: "Hoje, 09:20" },
  { tema: "IA generativa", formato: "Flashcards", total: 2, quando: "Ontem, 18:45" },
  { tema: "Efeito estufa e energia", formato: "Quiz", total: 4, quando: "11 nov, 12:10" },
];

export default function PainelRevisoes({ areas = [], questoes = [], summary, preview = false }) {
  const live = !!summary;
  const dias = summary?.week.map((d) => ({ dia: d.label, total: d.total })) ?? semana;
  const totalSemana = dias.reduce((n, d) => n + d.total, 0);
  const temas = areas.flatMap((a) => a.temas);
  const quizzes = summary?.week.reduce((n, d) => n + d.quizzes, 0) ?? totalSemana;
  const correct = summary?.week.reduce((n, d) => n + d.correct, 0) ?? 17;
  const history =
    summary?.history
      .filter((s) => s.completed_at)
      .map((s) => ({
        id: s.id,
        tema: s.names.join(", "),
        formato: s.format === "quiz" ? "Quiz" : "Flashcards",
        total: s.total,
        quando: new Date(s.completed_at).toLocaleDateString("pt-BR"),
      })) ?? historico;
  const sessionLinks = live
    ? [
        { href: "/paginaRevisoes/hoje", label: "Revisões pendentes para hoje" },
        ...summary.history
          .filter((session) => !session.completed_at)
          .map((session) => ({
            href: `/paginaSessaoRevisao?sessao=${session.id}`,
            label: "Retomar revisão em andamento",
          })),
      ]
    : [];
  return (
    <div className={preview ? `${styles.page} ${styles.previewContent}` : styles.page}>
      {!preview && (
        <div className={`${styles.dashboardHeader} mb-7`}>
          <div>
            <PageHeader eyebrow="Revisões" title="Central de" highlight="revisões." />
            <div className={styles.meta}>
              {live ? (
                <span>Sua prática de revisão</span>
              ) : (
                <>
                  <span className={styles.badge}>Prévia</span>
                  <span>Dados ilustrativos · 13 nov 2026</span>
                </>
              )}
            </div>
          </div>
        </div>
      )}
      <section className="wisen-panel mb-7 p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-wisen-titulo">Reforce o que você aprendeu</h2>
        <span aria-hidden="true" className="mt-2 block h-0.5 w-8 rounded-full bg-wisen-destaque" />
        <p className="mt-1 text-xs leading-5 text-wisen-texto-suave">
          Pratique os conceitos das notícias com quizzes e flashcards. Aqui você acompanha suas
          sessões; em Aprendizado, a evolução do seu conhecimento.
        </p>
      </section>
      <Link
        href="/paginaRevisoes/nova"
        data-wisen-hover="preserve"
        className={styles.novaRevisaoCard}
        aria-labelledby="nova-revisao-title"
      >
        <div className={styles.novaRevisaoConteudo}>
          <span className={styles.novaRevisaoIcone} aria-hidden="true">
            <Plus className={styles.novaRevisaoPlus} size={22} strokeWidth={2} />
          </span>
          <div className={styles.novaRevisaoTexto}>
            <h2 id="nova-revisao-title">Nova revisão</h2>
            <p>Escolha os assuntos e o formato da sua sessão.</p>
          </div>
        </div>
      </Link>
      {sessionLinks.length > 0 && (
        <ul
          className="mb-4 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap"
          aria-label="Atalhos de revisão"
        >
          {sessionLinks.map(({ href, label }) => (
            <li key={href} className="min-w-0 only:col-span-2">
              <Link
                href={href}
                data-wisen-hover="preserve"
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "h-full min-h-11 w-full justify-between bg-card px-3 py-2 text-left whitespace-normal hover:border-wisen-link-hover hover:bg-wisen-cliente-hover hover:text-wisen-link-hover focus-visible:text-wisen-link-hover dark:hover:bg-wisen-cliente-hover sm:px-4",
                )}
              >
                {label}
                <ArrowRight
                  size={16}
                  aria-hidden="true"
                  className="motion-safe:transition-transform motion-safe:group-hover/button:translate-x-1 motion-safe:group-focus-visible/button:translate-x-1"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <section className={styles.stats} aria-label="Resumo das revisões">
        {[
          {
            titulo: "Para revisar",
            valor: questoes.length,
            unidade: "questões disponíveis",
            detalhe: `${temas.length} temas em ${areas.length} áreas`,
            icon: BookOpen,
          },
          {
            titulo: "Revisadas hoje",
            valor: dias.at(-1).total,
            unidade: "questões concluídas",
            detalhe: "Atividades concluídas hoje",
            icon: CheckCheck,
          },
          {
            titulo: "Acertos nas revisões",
            valor: quizzes ? `${Math.round((correct / quizzes) * 100)}%` : "—",
            unidade: "nos últimos 7 dias",
            detalhe: `${correct} acertos em ${quizzes} questões de quiz`,
            icon: Target,
          },
          {
            titulo: "Constância de revisão",
            valor: summary?.streak ?? 4,
            unidade: "dias seguidos",
            detalhe:
              (summary?.streak ?? 4) > 0
                ? "A Zuzu está orgulhosa de você!"
                : "Dias consecutivos de prática",
            icon: StreakFlame,
          },
        ].map(({ titulo, valor, unidade, detalhe, icon: Icon }) => (
          <article className={styles.stat} key={titulo}>
            <div className={styles.statHeading}>
              <h2>{titulo}</h2>
              <span className={styles.statIcon} aria-hidden="true">
                <Icon />
              </span>
            </div>
            <div className={styles.statBody}>
              <strong>{valor}</strong>
              <span>{unidade}</span>
            </div>
            <p>{detalhe}</p>
          </article>
        ))}
      </section>
      <div className={styles.dashboardGrid}>
        <section className={styles.panel} aria-labelledby="ritmo-title">
          <div className={styles.panelHeader}>
            <h2 id="ritmo-title">Seu ritmo de revisão</h2>
            <span className={styles.nota}>Últimos 7 dias</span>
          </div>
          <div className={styles.ritmoResumo}>
            <strong>{totalSemana} questões revisadas</strong>
            <span>Um pouco por dia ajuda a consolidar o que você aprendeu.</span>
          </div>
          <div
            className={styles.barras}
            role="img"
            aria-label={dias.map((d) => `${d.dia}: ${d.total} questões`).join("; ")}
          >
            {dias.map((d) => (
              <div className={styles.barraColuna} key={d.dia}>
                <strong>{d.total}</strong>
                <div className={styles.barraTrilho}>
                  <span
                    style={{
                      height: `${(d.total / Math.max(1, ...dias.map((d) => d.total))) * 100}%`,
                    }}
                  />
                </div>
                <span>{d.dia}</span>
              </div>
            ))}
          </div>
        </section>
        <section className={styles.panel} aria-labelledby="proxima-title">
          <div className={styles.panelHeader}>
            <h2 id="proxima-title">Sua próxima sessão</h2>
          </div>
          <p className={styles.descricao}>
            {questoes.length
              ? "Escolha os temas que quer praticar e monte uma sessão de quiz ou flashcards."
              : "Ainda não há questões disponíveis para montar uma sessão."}
          </p>
          <dl className={styles.sessaoDados}>
            <div>
              <ListChecks size={18} aria-hidden="true" />
              <dt>Questões disponíveis</dt>
              <dd>{questoes.length}</dd>
            </div>
            <div>
              <BookOpen size={18} aria-hidden="true" />
              <dt>Conceitos disponíveis</dt>
              <dd>{temas.length}</dd>
            </div>
          </dl>
          {live && questoes.length > 0 && (
            <p className={styles.nota}>Cada sessão tem até 30 questões ou cartões.</p>
          )}
        </section>
        <section className={styles.panel} aria-labelledby="historico-title">
          <div className={styles.panelHeader}>
            <h2 id="historico-title">Últimas revisões</h2>
          </div>
          <ul className={styles.historico}>
            {history.map((item) => (
              <li key={item.id ?? item.tema}>
                <CheckCheck size={20} aria-hidden="true" />
                <div>
                  <strong>{item.tema}</strong>
                  <p>
                    {item.formato} · {item.total} {item.formato === "Quiz" ? "questões" : "cartões"}
                  </p>
                </div>
                <span>{item.quando}</span>
              </li>
            ))}
          </ul>
          <p className={styles.nota}>
            {live
              ? history.length
                ? "Sessões concluídas e salvas na sua conta."
                : "Suas sessões concluídas aparecerão aqui."
              : "Histórico demonstrativo de sessões concluídas."}
          </p>
        </section>
        <section className={styles.panel} aria-labelledby="areas-title">
          <div className={styles.panelHeader}>
            <h2 id="areas-title">Assuntos para reforçar</h2>
          </div>
          <ul className={styles.listaAreas}>
            {areas.map((area) => (
              <li key={area.id}>
                <div>
                  <strong>{area.nome}</strong>
                  <span>
                    {questoes.filter((q) => area.temas.some((t) => t.id === q.temaId)).length}{" "}
                    questões
                  </span>
                </div>
                <p>{area.temas.map((t) => t.nome).join(" e ")}</p>
              </li>
            ))}
          </ul>
          <Link href="/paginaConhecimento" data-wisen-hover="preserve" className={styles.voltar}>
            Acompanhar meu aprendizado <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </section>
      </div>
    </div>
  );
}
