"use client";

import Image from "next/image";
import { useLayoutEffect, useRef } from "react";
import anotacoes from "./apresentacaoLanding.module.css";
import { BannerImpacto } from "./bannerImpacto";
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
        Uma manchete sobre <span className={anotacoes.underline}>ajuste fiscal</span> fica mais
        fácil de ler quando você entende o que está em discussão e por que a decisão importa.
      </>
    ),
    tela: "noticia",
    alt: "Tela de Notícias do Wisen com a matéria sobre a alta do dólar e os conceitos relacionados.",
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
        Entender <span className={anotacoes.underline}>inflação de alimentos</span> ajuda a ler uma
        notícia sobre a alta do tomate e a interpretar o que outra matéria diz sobre o preço da
        cesta básica.
      </>
    ),
    tela: "conceito",
    alt: "Tela de Conceitos do Wisen com a definição de inflação de alimentos e uma notícia relacionada.",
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
        Nos planos Pro e Max, você vê o que já consolidou. Se tiver poucos minutos, pode dedicar a
        revisão ao que <span className={anotacoes.underline}>ainda gera dúvida</span>.
      </>
    ),
    tela: "aprendizado",
    alt: "Tela de Aprendizado do Wisen com progresso de exemplo e o total de conceitos consolidados e a reforçar.",
  },
];

const totalCenas = paineis.length + 1;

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
    const secao = percurso.parentElement;
    const [textoFinal, visualFinal] = cenas.at(-1).children;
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

      const opacidadeCapa = reduzir ? Number(posicao < 0.4) : 1 - suavizar(posicao, 0.05, 0.4);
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

    function ajustarEspacoFinal() {
      const fimDoPalco = palco.getBoundingClientRect().bottom;
      const fimDoConteudo = Math.max(
        textoFinal.getBoundingClientRect().bottom,
        visualFinal.getBoundingClientRect().bottom,
      );
      secao.style.setProperty("--espaco-final", `${Math.max(0, fimDoPalco - fimDoConteudo)}px`);
    }

    function configurar() {
      cancelAnimationFrame(quadro);
      percurso.dataset.rolagem = "";
      posicao = undefined;
      medirRolagem = true;
      atualizar(performance.now());
    }

    configurar();
    ajustarEspacoFinal();
    const observador = new ResizeObserver(ajustarEspacoFinal);
    for (const elemento of [palco, textoFinal, visualFinal]) observador.observe(elemento);
    movimentoReduzido.addEventListener("change", configurar);
    window.addEventListener("scroll", agendar, { passive: true });
    window.addEventListener("resize", agendar);

    return () => {
      cancelAnimationFrame(quadro);
      observador.disconnect();
      secao.style.removeProperty("--espaco-final");
      delete percurso.dataset.rolagem;
      movimentoReduzido.removeEventListener("change", configurar);
      window.removeEventListener("scroll", agendar);
      window.removeEventListener("resize", agendar);
    };
  }, []);

  return (
    <section id="sobre" aria-labelledby="impacto-titulo" className={styles.secao}>
      <div ref={percursoRef} className={styles.percurso} style={{ "--cenas": totalCenas }}>
        <div id="funcionalidades" className={styles.ancora} />
        <div ref={palcoRef} className={styles.palco}>
          <div className={styles.capa}>
            <BannerImpacto />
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
