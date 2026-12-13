"use client";

import { ArrowRight, MousePointer2, Pause, Play, RotateCcw } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { publicDemoPrefix } from "@/lib/public-demo";
import styles from "./recursosLanding.module.css";

const etapas = [
  {
    titulo: "Abra uma notícia",
    descricao: "Clique na reportagem sobre a alta do dólar.",
    imagem: "/landing-noticias-wisen.webp",
    alt: "Lista de notícias do Wisen com a reportagem sobre a alta do dólar.",
    clique: ["33%", "75%"],
    destaque: ["20.8%", "39.2%", "24.8%", "58.7%"],
  },
  {
    titulo: "Leia o contexto",
    descricao: "Leia o resumo e clique em “Taxa de câmbio” nos conceitos relacionados.",
    imagem: "/landing-contexto-wisen.webp",
    alt: "Notícia sobre a alta do dólar com um resumo e links para a fonte e os conceitos relacionados.",
    clique: ["79.3%", "52.8%"],
    destaque: ["74.1%", "49.5%", "11.3%", "6.6%"],
  },
  {
    titulo: "Entenda o conceito",
    descricao: "Veja o que é taxa de câmbio e como ela aparece nessa notícia.",
    imagem: "/landing-conceito-wisen.webp",
    alt: "Definição de taxa de câmbio com um exemplo de como a alta do dólar afeta o real.",
    clique: ["36%", "41%"],
    destaque: ["20.8%", "27.6%", "50.3%", "19.5%"],
  },
];

export function RecursosLanding() {
  const previewRef = useRef(null);
  const [etapaAtiva, setEtapaAtiva] = useState(0);
  const [reproduzindo, setReproduzindo] = useState(false);
  const [visivel, setVisivel] = useState(false);
  const [concluido, setConcluido] = useState(false);
  const animando = reproduzindo && visivel;
  const etapa = etapas[etapaAtiva];
  const [fromX, fromY] = etapas[etapaAtiva - 1]?.clique ?? ["13%", "31%"];
  const [left, top, width, height] = etapa.destaque;
  const proximaEtapa = etapas[etapaAtiva + 1];
  const controle = concluido ? "Rever tour" : reproduzindo ? "Pausar tour" : "Reproduzir tour";

  function selecionarEtapa(index) {
    setEtapaAtiva(index);
    setReproduzindo(false);
    setConcluido(false);
  }

  function avancarAutomaticamente() {
    if (proximaEtapa) {
      setEtapaAtiva(etapaAtiva + 1);
      return;
    }
    setReproduzindo(false);
    setConcluido(true);
  }

  useEffect(() => {
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotionPreference = () => setReproduzindo(!motionPreference.matches);
    syncMotionPreference();
    motionPreference.addEventListener("change", syncMotionPreference);
    const observer = new IntersectionObserver(([entry]) => setVisivel(entry.isIntersecting), {
      threshold: 0.5,
    });
    observer.observe(previewRef.current);

    return () => {
      observer.disconnect();
      motionPreference.removeEventListener("change", syncMotionPreference);
    };
  }, []);

  return (
    <section
      id="funcionalidades"
      aria-labelledby="funcionalidades-titulo"
      className="grid scroll-mt-24 items-center gap-6 border-y border-wisen-borda py-7 sm:gap-9 sm:py-10 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] xl:gap-12"
    >
      <div className="contents lg:col-start-2 lg:row-start-1 lg:block">
        <div data-scroll-reveal="">
          <h2
            id="funcionalidades-titulo"
            className="max-w-[17ch] text-[clamp(2rem,3.65vw,3.5rem)] leading-[1.06] font-semibold tracking-[-0.045em] text-balance text-wisen-titulo"
          >
            Da notícia <span className="text-primary">ao aprendizado.</span>
          </h2>
        </div>

        <div className="order-last lg:mt-6" data-scroll-reveal="">
          <div className="border-l-2 border-primary pl-4">
            <h3 className="text-lg font-semibold text-wisen-titulo sm:text-xl">{etapa.titulo}</h3>
            <p className="mt-1 min-h-[2.8em] max-w-[34ch] text-sm leading-relaxed text-wisen-texto-suave">
              {etapa.descricao}
            </p>
          </div>
          <ol aria-label="Etapas do tour" className="mt-4 flex flex-wrap gap-x-5 gap-y-1">
            {etapas.map(({ titulo }, index) => (
              <li key={titulo}>
                <button
                  type="button"
                  suppressHydrationWarning
                  aria-label={`Etapa ${index + 1}: ${titulo}`}
                  aria-current={index === etapaAtiva ? "step" : undefined}
                  aria-controls="funcionalidades-previa"
                  onClick={() => selecionarEtapa(index)}
                  className="relative grid min-h-11 min-w-11 cursor-pointer place-items-center rounded-md text-sm font-medium text-wisen-texto-suave hover:text-wisen-titulo focus-visible:outline-2 focus-visible:outline-primary aria-[current=step]:text-primary"
                >
                  {index + 1}
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden rounded-full bg-white/15"
                  >
                    {index < etapaAtiva || (index === etapaAtiva && concluido) ? (
                      <span className="block h-full bg-primary" />
                    ) : (
                      index === etapaAtiva && (
                        <span
                          data-playing={animando}
                          className={styles.progress}
                          onAnimationEnd={avancarAutomaticamente}
                        />
                      )
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ol>

          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1">
            <Link
              href="/auth"
              className="inline-flex min-h-11 items-center gap-2.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Começar a usar o Wisen
              <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
            </Link>
            <Link
              href={`${publicDemoPrefix}/paginaExplorar`}
              className="inline-flex min-h-11 items-center rounded-sm text-sm font-medium text-wisen-texto-suave underline-offset-4 hover:text-wisen-titulo hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Abrir demonstração
            </Link>
          </div>
        </div>
      </div>

      <div
        ref={previewRef}
        data-scroll-reveal=""
        className="rounded-[20px] border border-white/10 bg-[radial-gradient(ellipse_at_top_right,#3c4252,transparent_74%),#0b1321] p-2 sm:p-4 lg:col-start-1 lg:row-start-1 lg:p-3 xl:p-4"
      >
        <div
          id="funcionalidades-previa"
          className="relative isolate aspect-[1280/604] overflow-hidden rounded-xl border border-white/10 bg-[#141e32]"
        >
          {etapas.map(({ imagem, alt }, index) => (
            <Image
              key={imagem}
              src={imagem}
              alt={alt}
              aria-hidden={index !== etapaAtiva}
              fill
              unoptimized
              className="object-contain opacity-0 transition-opacity duration-200 aria-[hidden=false]:opacity-100 motion-reduce:transition-none"
            />
          ))}
          {proximaEtapa ? (
            <button
              type="button"
              suppressHydrationWarning
              aria-label={proximaEtapa.titulo}
              onClick={() => selecionarEtapa(etapaAtiva + 1)}
              className={styles.target}
              style={{ left, top, width, height }}
            />
          ) : (
            <div
              aria-hidden="true"
              className={styles.target}
              style={{ left, top, width, height }}
            />
          )}
          <div
            key={etapa.titulo}
            aria-hidden="true"
            data-playing={animando}
            data-click={Boolean(proximaEtapa)}
            className={styles.cursor}
            style={{
              "--from-x": fromX,
              "--from-y": fromY,
              "--click-x": etapa.clique[0],
              "--click-y": etapa.clique[1],
            }}
          >
            <MousePointer2 aria-hidden="true" className={styles.pointer} />
          </div>
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-2 px-1 sm:px-2">
          <button
            type="button"
            suppressHydrationWarning
            onClick={() => {
              if (concluido) selecionarEtapa(0);
              setReproduzindo(!reproduzindo);
            }}
            className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-lg px-1.5 text-sm font-semibold text-primary hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-primary"
          >
            {concluido ? (
              <RotateCcw aria-hidden="true" className="size-4" />
            ) : reproduzindo ? (
              <Pause aria-hidden="true" className="size-4" />
            ) : (
              <Play aria-hidden="true" className="size-4" />
            )}
            {controle}
          </button>
          <span className="text-xs tabular-nums text-wisen-texto-suave">
            Etapa {etapaAtiva + 1} de {etapas.length}
          </span>
        </div>
      </div>
    </section>
  );
}
