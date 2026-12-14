"use client";

import { useEffect, useRef } from "react";
import styles from "./bannerImpacto.module.css";

const diferenciais = [
  {
    titulo: "Vá além da manchete",
    descricao: "Viu que o dólar subiu? Leia o contexto para entender o que está por trás da alta.",
  },
  {
    titulo: "Entenda os conceitos na prática",
    descricao:
      "Abra a explicação sobre taxa de câmbio e veja como ela ajuda a entender o preço de produtos importados.",
  },
  {
    titulo: "Conecte uma notícia à próxima",
    descricao:
      "Revise com perguntas curtas. Quando o câmbio voltar às manchetes, você já vai saber por onde começar.",
  },
];

export function BannerImpacto() {
  const pilhaRef = useRef(null);

  useEffect(() => {
    const pilha = pilhaRef.current;
    let visivel = false;

    function atualizarRotacao() {
      pilha.toggleAttribute("data-girando", visivel && !document.hidden);
    }

    const observador = new IntersectionObserver(([entrada]) => {
      visivel = entrada.isIntersecting;
      atualizarRotacao();
    });
    observador.observe(pilha);
    document.addEventListener("visibilitychange", atualizarRotacao);

    return () => {
      observador.disconnect();
      document.removeEventListener("visibilitychange", atualizarRotacao);
    };
  }, []);

  return (
    <section id="sobre" aria-labelledby="impacto-titulo" className={styles.secao}>
      <div className={styles.layout}>
        <h2 id="impacto-titulo" className={styles.titulo} data-scroll-reveal="">
          <span>A notícia passa.</span>
          <em>O entendimento fica.</em>
        </h2>

        <div className={styles.baralho} data-scroll-reveal="">
          <div className={styles.pilha} aria-hidden="true" ref={pilhaRef}>
            {diferenciais.map(({ titulo, descricao }) => (
              <article key={titulo} className={styles.card}>
                <div className={styles.conteudo}>
                  <h3>{titulo}</h3>
                  <p>{descricao}</p>
                </div>
              </article>
            ))}
          </div>

          <ul className="sr-only">
            {diferenciais.map(({ titulo, descricao }) => (
              <li key={titulo}>
                <h3>{titulo}</h3>
                <p>{descricao}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
