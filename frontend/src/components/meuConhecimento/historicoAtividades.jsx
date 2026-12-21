"use client";

import { BookOpen, CheckCircle2, ChevronRight, FileText, HelpCircle } from "lucide-react";
import { useState } from "react";
import Link from "@/components/demo/link";
import styles from "./conhecimento.module.css";
import { SeletorSegmentado } from "./seletorSegmentado";

const activities = [
  {
    id: 1,
    type: "Leu uma notícia",
    detail: "Copom mantém taxa Selic em 10,50% ao ano",
    category: "Economia",
    time: "há 2 horas",
    icon: FileText,
    filter: "Leituras",
    href: "/artigo",
  },
  {
    id: 2,
    type: "Identificou uma lacuna",
    detail: "Inflação de demanda",
    category: "Economia",
    time: "há 5 horas",
    icon: HelpCircle,
    filter: "Conceitos",
    href: "/paginaConceito",
  },
  {
    id: 3,
    type: "Concluiu uma revisão",
    detail: "Política monetária — 8 de 10 acertos",
    time: "há 1 dia",
    icon: CheckCircle2,
    filter: "Revisões",
    href: "/paginaRevisoes",
  },
  {
    id: 4,
    type: "Explorou um conceito",
    detail: "Efeito estufa",
    category: "Meio ambiente",
    time: "há 1 dia",
    icon: BookOpen,
    filter: "Conceitos",
    href: "/paginaConceito",
  },
  {
    id: 5,
    type: "Leu uma notícia",
    detail: "União Europeia aprova novas regras para Inteligência Artificial",
    category: "Tecnologia",
    time: "há 2 dias",
    icon: FileText,
    filter: "Leituras",
    href: "/artigo",
  },
  {
    id: 6,
    type: "Concluiu uma revisão",
    detail: "Acordo de Paris — 6 de 8 acertos",
    time: "há 3 dias",
    icon: CheckCircle2,
    filter: "Revisões",
    href: "/paginaRevisoes",
  },
];

const activityLabels = {
  reading: ["Registrou leitura", "Leituras", FileText],
  quiz: ["Concluiu um quiz", "Revisões", CheckCircle2],
  flashcards: ["Concluiu uma sessão de flashcards", "Revisões", BookOpen],
  gap: ["Registrou uma dúvida", "Conceitos", HelpCircle],
  correct: ["Acertou uma questão", "Revisões", CheckCircle2],
  partial: ["Respondeu parcialmente", "Revisões", BookOpen],
  incorrect: ["Respondeu uma questão incorretamente", "Revisões", HelpCircle],
};
const activityDate = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

export function HistoricoAtividades({ history }) {
  const [filter, setFilter] = useState("Todas");
  const [expanded, setExpanded] = useState(false);
  const records = history
    ? history.map(({ id, kind, target_id, title, occurred_at }) => {
        const [type, filter, icon] = activityLabels[kind];
        const href =
          kind === "reading"
            ? `/paginaEvento?id=${target_id}`
            : kind === "quiz" || kind === "flashcards"
              ? `/paginaSessaoRevisao?sessao=${target_id}`
              : `/paginaConceito?id=${target_id}`;
        return {
          id: `${kind}:${id}`,
          type,
          filter,
          icon,
          href,
          detail: title,
          time: activityDate.format(new Date(occurred_at)),
        };
      })
    : activities;
  const filtered = records.filter((item) => filter === "Todas" || item.filter === filter);
  const visible = expanded ? filtered : filtered.slice(0, 4);
  return (
    <section className={`${styles.panel} ${styles.history}`} aria-labelledby="history-title">
      <div className={styles.panelHeader}>
        <div>
          <h2 id="history-title">Seu aprendizado em movimento</h2>
        </div>
      </div>
      <SeletorSegmentado
        label="Filtrar atividades"
        className={styles.activityFilters}
        options={["Todas", "Leituras", "Revisões", "Conceitos"].map((label) => ({
          value: label,
          label,
        }))}
        value={filter}
        onChange={(value) => {
          setFilter(value);
          setExpanded(false);
        }}
      />
      <div className={styles.activityList} aria-live="polite">
        {visible.length === 0 && (
          <p className="py-4 text-sm text-wisen-texto-suave">
            Nenhuma atividade registrada neste filtro.
          </p>
        )}
        {visible.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              href={item.href}
              className={styles.activity}
              data-wisen-hover="preserve"
              key={item.id}
            >
              <span className={styles.activityIcon}>
                <Icon size={16} aria-hidden="true" />
              </span>
              <div className={styles.activityText}>
                <strong>{item.type}</strong>
                <p title={item.detail}>
                  {item.detail}
                  {item.category ? ` · ${item.category}` : ""}
                </p>
              </div>
              <span className={styles.activityTime}>{item.time}</span>
              <ChevronRight className={styles.activityArrow} size={16} aria-hidden="true" />
            </Link>
          );
        })}
      </div>
      <div className={styles.historyFooter}>
        <span>
          {visible.length} de {filtered.length} atividades
        </span>
        {filtered.length > 4 && (
          <button
            type="button"
            className={styles.textButton}
            data-wisen-hover="preserve"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? "Mostrar menos" : "Ver todas as atividades"}
          </button>
        )}
      </div>
    </section>
  );
}
