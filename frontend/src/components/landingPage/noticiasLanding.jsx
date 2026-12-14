"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { noticiasDeReserva } from "@/data/noticiasLanding";
import { escolherCapasNoticias } from "@/lib/capas-noticias";
import { publicDemoPrefix } from "@/lib/public-demo";
import { requisitar } from "@/services/api";
import annotationStyles from "./apresentacaoLanding.module.css";
import styles from "./noticiasLanding.module.css";

const minimoDeCards = 14;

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
  const tituloRef = useRef(null);
  const [noticias, setNoticias] = useState([]);

  useLayoutEffect(() => {
    if (typeof IntersectionObserver !== "function") return;

    const titulo = tituloRef.current;
    titulo.dataset.underline = "pending";
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        titulo.dataset.underline = "visible";
      } else if (entry.boundingClientRect.top >= window.innerHeight) {
        titulo.dataset.underline = "pending";
      }
    });
    observer.observe(titulo);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    requisitar("/public-preview/news", { signal: controller.signal })
      .then(({ items }) => {
        if (items.length) setNoticias(items);
      })
      .catch(() => {
        // A seleção de matérias publicadas continua disponível sem o feed.
      });
    return () => controller.abort();
  }, []);

  const itens = [
    ...noticias,
    ...noticiasDeReserva.slice(0, Math.max(0, minimoDeCards - noticias.length)),
  ];
  const imagens = escolherCapasNoticias(itens);
  const cards = itens.map((item, index) => ({
    ...item,
    imagem: imagens[index],
    href: item.href ?? `${publicDemoPrefix}/paginaEvento?id=${encodeURIComponent(item.id)}`,
  }));
  const primeiraFaixa = cards.filter((_, index) => index % 2 === 0);
  const segundaFaixa = cards.filter((_, index) => index % 2 === 1);

  return (
    <section id="noticias" aria-labelledby="noticias-titulo" className={styles.secao}>
      <div className={styles.cabecalho}>
        <h2 id="noticias-titulo">
          <span ref={tituloRef} className={annotationStyles.underline}>
            Notícias em contexto
          </span>
        </h2>
      </div>
      <div className={styles.faixas}>
        <FaixaNoticias noticias={primeiraFaixa} reversa />
        <FaixaNoticias noticias={segundaFaixa} />
      </div>
    </section>
  );
}
