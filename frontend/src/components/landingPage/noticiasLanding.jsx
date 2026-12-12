"use client";

import Image from "next/image";
import Link from "next/link";
import { noticiasDeReserva } from "@/data/noticiasLanding";
import { escolherCapasNoticias } from "@/lib/capas-noticias";
import styles from "./noticiasLanding.module.css";

function FaixaNoticias({ noticias, reversa = false }) {
  function renderizarCards(copia = false) {
    return noticias.map(({ id, title, date, topics, source, imagem, href }) => (
      <li key={id} className={styles.card}>
        <Link
          href={href}
          prefetch={false}
          tabIndex={copia ? -1 : undefined}
          className={styles.capa}
          onFocus={({ currentTarget }) => {
            if (currentTarget.matches(":focus-visible")) {
              currentTarget.scrollIntoView({
                block: "nearest",
                inline: "nearest",
                behavior: "instant",
              });
            }
          }}
          onBlur={({ currentTarget, relatedTarget }) => {
            const faixa = currentTarget.closest("[data-animada]");
            if (faixa && !faixa.contains(relatedTarget)) faixa.scrollLeft = 0;
          }}
        >
          <Image src={imagem} alt="" fill sizes="(max-width: 640px) 58vw, max(192px, 19.5vw)" />
          <div className={styles.conteudo}>
            <p className={styles.metadados}>
              {source ?? topics?.[0] ?? "Atualidades"}
              {date && <span>{date}</span>}
            </p>
            <h3>{title}</h3>
          </div>
        </Link>
      </li>
    ));
  }

  return (
    <div
      className={styles.faixa}
      data-animada=""
      data-reversa={reversa || undefined}
      style={{ "--duracao-faixa": `${noticias.length * 6}s` }}
    >
      <div className={styles.trilho}>
        <ul className={styles.grupo}>{renderizarCards()}</ul>
        <ul className={`${styles.grupo} ${styles.copia}`} aria-hidden="true">
          {renderizarCards(true)}
        </ul>
      </div>
    </div>
  );
}

export function NoticiasLanding() {
  const itens = noticiasDeReserva;
  const imagens = escolherCapasNoticias(itens);
  const cards = itens.map((item, index) => ({
    ...item,
    imagem: imagens[index],
  }));
  const primeiraFaixa = cards.filter((_, index) => index % 2 === 0);
  const segundaFaixa = cards.filter((_, index) => index % 2 === 1);

  return (
    <section id="noticias" aria-labelledby="noticias-titulo" className={styles.secao}>
      <div className={styles.cabecalho}>
        <h2 id="noticias-titulo">Notícias em contexto</h2>
      </div>
      <div className={styles.faixas}>
        <FaixaNoticias noticias={primeiraFaixa} reversa />
        <FaixaNoticias noticias={segundaFaixa} />
      </div>
    </section>
  );
}
