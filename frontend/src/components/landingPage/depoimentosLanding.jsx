"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./depoimentosLanding.module.css";

const relatos = [
  {
    nome: "Marina Campos",
    perfil: "Liderança de equipe",
    texto:
      "O Wisen transforma assuntos complexos em algo claro e acessível. Com ele, consigo entender melhor temas importantes e tomar decisões com mais confiança.",
  },
  {
    nome: "Felipe Nogueira",
    perfil: "Profissional especialista",
    texto:
      "A plataforma me ajuda a organizar ideias, conectar conteúdos e aprender de forma muito mais leve. O jeito como os temas são apresentados faz toda a diferença.",
  },
  {
    nome: "Camila Duarte",
    perfil: "Analista",
    texto:
      "Desde o início, o Wisen me deu uma visão muito mais clara do que estou aprendendo. É simples, inteligente e extremamente útil no dia a dia.",
  },
];

export function DepoimentosLanding() {
  const carrossel = useRef(null);
  const [indice, setIndice] = useState(0);
  const [anuncio, setAnuncio] = useState("");
  const [emExibicao, setEmExibicao] = useState(false);

  useEffect(() => {
    let naTela = false;

    function atualizarExibicao() {
      setEmExibicao(naTela && !document.hidden);
    }

    const observador = new IntersectionObserver(([entrada]) => {
      naTela = entrada.isIntersecting;
      atualizarExibicao();
    });

    observador.observe(carrossel.current);
    document.addEventListener("visibilitychange", atualizarExibicao);

    return () => {
      observador.disconnect();
      document.removeEventListener("visibilitychange", atualizarExibicao);
    };
  }, []);

  function selecionar(posicao) {
    if (posicao === indice) return;

    const { nome, perfil, texto } = relatos[posicao];
    setIndice(posicao);
    setAnuncio(`“${texto}” ${nome}, ${perfil}.`);
  }

  return (
    <section
      ref={carrossel}
      id="depoimentos"
      aria-label="Depoimentos sobre o Wisen"
      className={`scroll-mt-24 text-wisen-titulo ${styles.secao}`}
      data-em-exibicao={emExibicao}
    >
      <div className={styles.fundo} aria-hidden="true">
        <div className={styles.luz} />
      </div>

      <fieldset className={styles.indicadores} data-scroll-reveal="">
        <legend className="sr-only">Escolher depoimento</legend>
        {relatos.map(({ nome }, posicao) => (
          <button
            key={nome}
            type="button"
            suppressHydrationWarning
            aria-label={`Exibir depoimento de ${nome}`}
            aria-current={posicao === indice ? "true" : undefined}
            onClick={() => selecionar(posicao)}
          >
            {posicao === indice && (
              <span
                aria-hidden="true"
                className={styles.progresso}
                onAnimationEnd={() => setIndice((posicao + 1) % relatos.length)}
              />
            )}
          </button>
        ))}
      </fieldset>

      <div className={styles.depoimentos} data-scroll-reveal="">
        {relatos.map(({ nome, perfil, texto }, posicao) => (
          <figure
            key={nome}
            className={styles.depoimento}
            data-ativo={posicao === indice}
            aria-hidden={posicao !== indice}
          >
            <blockquote className={styles.citacao}>
              <p>“{texto}”</p>
            </blockquote>
            <figcaption className="mt-6 text-sm sm:mt-8 sm:text-base">
              <p className="font-semibold">{nome}</p>
              <p className="mt-1 text-wisen-texto-forte">{perfil}</p>
            </figcaption>
          </figure>
        ))}
      </div>

      <p className="sr-only" role="status">
        {anuncio}
      </p>
    </section>
  );
}
