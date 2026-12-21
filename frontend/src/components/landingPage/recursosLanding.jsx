"use client";

import { ArrowDown } from "lucide-react";
import Image from "next/image";
import { useLayoutEffect, useRef } from "react";
import anotacoes from "./apresentacaoLanding.module.css";
import styles from "./recursosLanding.module.css";

const paineis = [
  {
    area: "Ao ler",
    titulo: (
      <>
        Acompanhe assuntos que antes você <em className={anotacoes.circle}>pulava</em>.
      </>
    ),
    descricao: (
      <>
        Numa notícia sobre o <span className={anotacoes.underline}>orçamento das famílias</span>,
        leia o contexto e abra os conceitos que ajudam a entender por que os preços pesam mais.
      </>
    ),
    tela: "noticia",
    alt: "Notícia no Wisen sobre como a inflação muda o orçamento das famílias.",
  },
  {
    area: "Na próxima notícia",
    titulo: (
      <>
        Use o que <em className={anotacoes.circle}>aprendeu</em> em outras leituras.
      </>
    ),
    descricao: (
      <>
        A explicação de <span className={anotacoes.underline}>inflação</span> ajuda a entender por
        que o mesmo salário compra menos quando os preços sobem.
      </>
    ),
    tela: "conceito",
    alt: "Tela de Conceitos do Wisen com a definição de inflação.",
  },
  {
    area: "Na hora de revisar",
    titulo: (
      <>
        Saiba o que vale <em className={anotacoes.circle}>revisar</em>.
      </>
    ),
    descricao: (
      <>
        Nos planos Pro e Max, acompanhe o que já consolidou e escolha um tema para reforçar com{" "}
        <span className={anotacoes.underline}>quizzes ou flashcards</span>.
      </>
    ),
    tela: "aprendizado",
    alt: "Tela de Aprendizado do Wisen com o nível estimado e os totais de conceitos consolidados e a reforçar.",
  },
];

const totalCenas = paineis.length + 2; // A mesma capa abre e encerra o percurso.

function limitar(valor) {
  return Math.max(0, Math.min(1, valor));
}

function suavizar(valor, inicio, fim) {
  const progresso = limitar((valor - inicio) / (fim - inicio));
  return progresso * progresso * (3 - 2 * progresso);
}

export function RecursosLanding() {
  const percursoRef = useRef(null);
  const palcoRef = useRef(null);

  useLayoutEffect(() => {
    const percurso = percursoRef.current;
    const palco = palcoRef.current;
    const [capa, ...cenas] = palco.children;
    const movimentoReduzido = window.matchMedia("(prefers-reduced-motion: reduce)");
    const ultimaCena = totalCenas - 1;
    let quadro = 0;
    let medirRolagem = true;
    let destino = 0;
    let posicao;
    let instanteAnterior;

    function atualizar(instante) {
      quadro = 0;
      if (medirRolagem) {
        const limites = percurso.getBoundingClientRect();
        const distancia = limites.height - palco.offsetHeight;
        if (distancia <= 0) return;
        const progresso = limitar(-limites.top / distancia);
        destino = limitar((progresso * totalCenas - 0.5) / ultimaCena) * ultimaCena;
        medirRolagem = false;
      }

      const reduzir = movimentoReduzido.matches;
      const diferenca = destino - posicao;
      const intervalo = instante - (instanteAnterior ?? instante - 1000 / 60);
      const anterior = posicao;

      if (reduzir || anterior === undefined || Math.abs(diferenca) >= 1.25) {
        posicao = destino;
      } else {
        // A imagem acompanha os passos da roda sem saltar diretamente para cada posição.
        posicao += diferenca * (1 - Math.exp(-intervalo / 48));
        if (Math.abs(destino - posicao) < 0.002) posicao = destino;
      }

      if (posicao !== destino) {
        quadro = requestAnimationFrame(atualizar);
        instanteAnterior = instante;
      } else {
        instanteAnterior = undefined;
      }
      if (posicao === anterior) return;

      const distanciaDaCapa = Math.min(posicao, ultimaCena - posicao);
      const opacidadeCapa = reduzir
        ? Number(distanciaDaCapa < 0.4)
        : 1 - suavizar(distanciaDaCapa, 0.05, 0.4);
      capa.style.opacity = opacidadeCapa;
      capa.inert = opacidadeCapa === 0;

      for (const [indice, cena] of cenas.entries()) {
        const tempo = posicao - (indice + 1);
        const visualEntrando = reduzir ? Number(tempo >= -0.4) : suavizar(tempo + 1, 0.1, 0.63);
        const visualSaindo = reduzir ? Number(tempo >= 0.6) : suavizar(tempo, 0.1, 0.63);
        const textoEntrando = limitar(visualEntrando * 2 - 1);
        const textoSaindo = limitar(visualSaindo * 2);

        cena.style.setProperty("--visual-entrada", visualEntrando);
        cena.style.setProperty("--visual-saida", visualSaindo);
        cena.style.setProperty("--texto-entrada", textoEntrando);
        cena.style.setProperty("--texto-saida", textoSaindo);
        cena.toggleAttribute("data-texto-visivel", textoEntrando > 0.9 && textoSaindo < 0.1);
      }
    }

    function agendar() {
      medirRolagem = true;
      if (!quadro) quadro = requestAnimationFrame(atualizar);
    }

    function configurar() {
      cancelAnimationFrame(quadro);
      percurso.dataset.rolagem = "";
      posicao = undefined;
      medirRolagem = true;
      atualizar(performance.now());
    }

    configurar();
    movimentoReduzido.addEventListener("change", configurar);
    window.addEventListener("scroll", agendar, { passive: true });
    window.addEventListener("resize", agendar);

    return () => {
      cancelAnimationFrame(quadro);
      delete percurso.dataset.rolagem;
      movimentoReduzido.removeEventListener("change", configurar);
      window.removeEventListener("scroll", agendar);
      window.removeEventListener("resize", agendar);
    };
  }, []);

  return (
    <section aria-labelledby="funcionalidades-titulo" className={styles.secao}>
      <div ref={percursoRef} className={styles.percurso} style={{ "--cenas": totalCenas }}>
        <div id="funcionalidades" className={styles.ancora} />
        <div ref={palcoRef} className={styles.palco}>
          <div className={styles.capa}>
            <div className={styles.abertura}>
              <h2 id="funcionalidades-titulo" className={styles.titulo}>
                <span>Como funciona</span>
                <em>o Wisen.</em>
              </h2>
              <a href="#funcionalidades" className={styles.link}>
                Ver como funciona <ArrowDown size={18} aria-hidden="true" />
              </a>
            </div>
          </div>
          {paineis.map((painel) => (
            <article key={painel.area} className={styles.cena}>
              <div className={styles.texto}>
                <p className={styles.area}>{painel.area}</p>
                <h3>{painel.titulo}</h3> <p className={styles.descricao}>{painel.descricao}</p>
              </div>
              <div className={styles.visual}>
                <div className={styles.midia}>
                  <picture className={styles.captura}>
                    <source
                      media="(width < 760px)"
                      srcSet={`/tour-wisen/${painel.tela}-mobile.png`}
                    />
                    <Image
                      src={`/tour-wisen/${painel.tela}.png`}
                      alt={painel.alt}
                      fill
                      unoptimized
                      draggable={false}
                    />
                  </picture>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
