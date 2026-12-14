"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { noticiasDeReserva } from "@/data/noticiasLanding";
import { escolherCapasNoticias } from "@/lib/capas-noticias";
import { publicDemoPrefix } from "@/lib/public-demo";
import { requisitar } from "@/services/api";
import styles from "./noticiasLanding.module.css";

const minimoDeCards = 14;

function ConteudoNoticia({ noticia: { title, date, topics, source, imagem } }) {
  return (
    <>
      <Image src={imagem} alt="" fill sizes="(max-width: 640px) 58vw, max(192px, 19.5vw)" />
      <div className={styles.conteudo}>
        <p className={styles.metadados}>
          {source ?? topics?.[0] ?? "Atualidades"}
          {date && <span>{date}</span>}
        </p>
        <h3>{title}</h3>
      </div>
    </>
  );
}

function FaixaNoticias({ noticias, reversa = false }) {
  const [destaque, setDestaque] = useState(null);
  const trilhoRef = useRef(null);
  const acompanhando = destaque !== null;

  useEffect(() => {
    if (!acompanhando) return;

    const [animacao] = trilhoRef.current.getAnimations();
    animacao?.updatePlaybackRate(0.65);

    function encerrarComEscape(event) {
      if (event.key === "Escape") setDestaque(null);
    }

    window.addEventListener("keydown", encerrarComEscape);
    return () => {
      animacao?.updatePlaybackRate(1);
      window.removeEventListener("keydown", encerrarComEscape);
    };
  }, [acompanhando]);

  useEffect(() => {
    if (!destaque) return;

    const observador = new IntersectionObserver(
      ([entrada]) => {
        if (!entrada.isIntersecting) {
          setDestaque((atual) => (atual === destaque ? null : atual));
        }
      },
      { root: destaque.closest("[data-animada]") },
    );
    observador.observe(destaque);
    return () => observador.disconnect();
  }, [destaque]);

  function renderizarCards(copia = false) {
    return noticias.map((noticia) => (
      <li key={noticia.id} className={styles.card}>
        <Link
          href={noticia.href}
          prefetch={false}
          tabIndex={copia ? -1 : undefined}
          className={styles.capa}
          data-noticia={noticia.id}
          data-copia={copia || undefined}
          data-acompanhada={
            (destaque?.dataset.noticia === String(noticia.id) &&
              Boolean(destaque.dataset.copia) === copia) ||
            undefined
          }
          onFocus={({ currentTarget }) => {
            if (currentTarget.matches(":focus-visible")) {
              setDestaque(null);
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
          <ConteudoNoticia noticia={noticia} />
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
      onPointerLeave={() => setDestaque(null)}
      onPointerMove={({ currentTarget, target, pointerType }) => {
        if (pointerType === "mouse" && !currentTarget.querySelector(":focus-visible")) {
          setDestaque(target.closest("a[data-noticia]"));
        }
      }}
    >
      <div ref={trilhoRef} className={styles.trilho}>
        <ul className={styles.grupo}>{renderizarCards()}</ul>
        <ul className={`${styles.grupo} ${styles.copia}`} aria-hidden="true">
          {renderizarCards(true)}
        </ul>
      </div>
    </div>
  );
}

export function NoticiasLanding() {
  const [noticias, setNoticias] = useState([]);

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
    <section
      id="noticias"
      aria-label="Notícias em contexto"
      className={`${styles.secao} -mt-10 md:-mt-12 lg:-mt-16`}
    >
      <div className={styles.faixas}>
        <FaixaNoticias noticias={primeiraFaixa} reversa />
        <FaixaNoticias noticias={segundaFaixa} />
      </div>
    </section>
  );
}
