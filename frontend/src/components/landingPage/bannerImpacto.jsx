"use client";

import { useEffect, useState } from "react";
import { EffectCreative } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import "swiper/css";
import "swiper/css/effect-creative";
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

const modulos = [EffectCreative];
const duracaoDaTransicao = 1550;
const tempoDeLeitura = 1700;
const perspectiva = {
  prev: {
    translate: ["calc(-1 * var(--distancia-lateral))", "16%", -160],
    rotate: [8, 40, -28],
    opacity: 0.52,
    scale: 0.85,
  },
  next: {
    translate: ["var(--distancia-lateral)", "12%", -120],
    rotate: [-7, -34, 24],
    opacity: 0.62,
    scale: 0.87,
  },
};
// As duas voltas dão espaço para o Swiper reposicionar as cartas fora da área visível.
const cartas = [...diferenciais, ...diferenciais];

export function BannerImpacto() {
  const [swiper, setSwiper] = useState(null);

  useEffect(() => {
    if (!swiper) return;

    const movimentoReduzido = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visivel = false;
    let temporizador;

    function avancarCarta() {
      if (swiper.destroyed || !visivel || document.hidden) return;

      const duracao = movimentoReduzido.matches ? 0 : duracaoDaTransicao;
      swiper.slideNext(duracao);
      // O próximo avanço independe de o navegador emitir transitionend.
      temporizador = window.setTimeout(avancarCarta, duracao + tempoDeLeitura);
    }

    function atualizarRotacao() {
      window.clearTimeout(temporizador);
      if (visivel && !document.hidden) {
        temporizador = window.setTimeout(avancarCarta, tempoDeLeitura);
      }
    }

    const observador = new IntersectionObserver(([entrada]) => {
      visivel = entrada.isIntersecting;
      atualizarRotacao();
    });
    observador.observe(swiper.el);
    document.addEventListener("visibilitychange", atualizarRotacao);

    return () => {
      observador.disconnect();
      document.removeEventListener("visibilitychange", atualizarRotacao);
      window.clearTimeout(temporizador);
    };
  }, [swiper]);

  return (
    <section id="sobre" aria-labelledby="impacto-titulo" className={styles.secao}>
      <div className={styles.layout}>
        <h2 id="impacto-titulo" className={styles.titulo} data-scroll-reveal="">
          <span>A notícia passa.</span>
          <em>O entendimento fica.</em>
        </h2>

        <div className={styles.baralho} data-scroll-reveal="">
          <Swiper
            className={styles.pilha}
            aria-hidden="true"
            modules={modulos}
            effect="creative"
            creativeEffect={perspectiva}
            initialSlide={diferenciais.length}
            centeredSlides
            loop
            loopAdditionalSlides={1}
            loopPreventsSliding={false}
            allowTouchMove={false}
            onSwiper={setSwiper}
          >
            {cartas.map(({ titulo, descricao }, indice) => (
              <SwiperSlide
                key={`${indice < diferenciais.length ? "primeira" : "segunda"}-${titulo}`}
                className={styles.slide}
              >
                <article className={`swiper-slide-transform ${styles.card}`}>
                  <div className={styles.conteudo}>
                    <h3>{titulo}</h3>
                    <p>{descricao}</p>
                  </div>
                </article>
              </SwiperSlide>
            ))}
          </Swiper>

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
