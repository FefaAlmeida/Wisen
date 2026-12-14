"use client";

import { ChevronDown } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { obterPlano } from "@/lib/planos";
import corujaFaq from "../../../public/coruja-wisen-faq.png";
import motion from "./landingMotion.module.css";

const faqs = [
  {
    pergunta: "Por onde começo se ainda sei pouco de economia?",
    resposta:
      "Comece por uma notícia que chame sua atenção. Numa matéria sobre a alta do dólar, por exemplo, você pode ler o contexto e abrir o conceito de taxa de câmbio para entender o que mudou e por que isso pode encarecer produtos importados. Esse caminho está disponível no Free.",
  },
  {
    pergunta: "E se eu entender a notícia, mas travar em um trecho?",
    resposta:
      "No Pro e no Max, você pode pedir uma explicação só do trecho que gerou a dúvida. Quando o texto estiver disponível no Wisen, selecione ou cole a passagem em “Entenda um trecho” para pedir uma explicação em linguagem mais simples.",
  },
  {
    pergunta: "Como posso revisar o que aprendi lendo as notícias?",
    resposta:
      "No Pro e no Max, você escolhe os temas e monta uma sessão de revisão. No quiz, responda questões de múltipla escolha e confira as explicações. Nos flashcards, tente lembrar a resposta antes de virar o cartão.",
  },
  {
    pergunta: "Em que caso vale escolher o Max em vez do Pro?",
    resposta: `Os dois planos têm os mesmos recursos. O Pro inclui ${obterPlano("pro").limite} explicações personalizadas por mês. Se você costuma pedir várias explicações ao longo do dia e precisa de mais margem, o Max inclui ${obterPlano("max").limite} por mês.`,
  },
  {
    pergunta: "Se eu cancelar a renovação, perco acesso na hora?",
    resposta:
      "Ao cancelar a renovação da assinatura no cartão, você mantém o acesso aos recursos pagos até o fim do período que já pagou. Para cancelar, abra a seção “Assinatura” no seu perfil.",
  },
];

export function PerguntasFrequentes() {
  const [abertoIndex, setAbertoIndex] = useState(null);
  const owlPerchRef = useRef(null);

  useEffect(() => {
    if (typeof IntersectionObserver !== "function") return;

    const perch = owlPerchRef.current;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio >= 0.95) perch.dataset.owlFlight = "";
        if (!entry.isIntersecting) delete perch.dataset.owlFlight;
      },
      { threshold: [0, 0.95] },
    );

    observer.observe(perch);
    return () => observer.disconnect();
  }, []);

  const toggleFaq = (index) => {
    setAbertoIndex((anterior) => (anterior === index ? null : index));
  };

  return (
    <section
      id="faq"
      aria-labelledby="faq-titulo"
      className="relative w-screen -mx-[calc(50vw-50%)] mt-0 scroll-mt-24"
    >
      <div className="relative isolate overflow-hidden border-t border-[#293B5C] px-6 pb-6 pt-8 text-white sm:px-10 md:px-14 md:pb-7 md:pt-10">
        <div className="relative z-10 mx-auto grid max-w-[1360px] grid-cols-1 items-start gap-4 lg:grid-cols-12 lg:gap-10">
          {/* Introdução */}
          <div
            className="flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-6 lg:col-span-5 lg:justify-start lg:self-center"
            data-scroll-reveal=""
          >
            <h2
              id="faq-titulo"
              className="text-center font-(family-name:--landing-display-font) text-[clamp(2rem,3.6vw,3rem)] leading-[1.12] font-normal tracking-[-0.025em] text-white sm:text-left"
            >
              Ainda tem <br className="hidden sm:block" />
              perguntas<span className="text-primary">?</span>
            </h2>
            <div
              ref={owlPerchRef}
              aria-hidden="true"
              className="pointer-events-none w-20 shrink-0 sm:w-28 xl:w-32"
            >
              <div className={motion.faqOwl}>
                <Image src={corujaFaq} alt="" unoptimized className="h-auto w-full" />
                <Image
                  src={corujaFaq}
                  alt=""
                  unoptimized
                  className={`${motion.faqOwlWing} ${motion.faqOwlWingLeft}`}
                />
                <Image
                  src={corujaFaq}
                  alt=""
                  unoptimized
                  className={`${motion.faqOwlWing} ${motion.faqOwlWingRight}`}
                />
              </div>
            </div>
          </div>

          {/* Perguntas */}
          <div className="lg:col-span-7">
            {faqs.map((item, index) => {
              const estaAberto = abertoIndex === index;

              return (
                <div
                  key={item.pergunta}
                  className="border-b border-white/10 last:border-b-0"
                  data-scroll-reveal=""
                >
                  <button
                    type="button"
                    suppressHydrationWarning
                    onClick={() => toggleFaq(index)}
                    aria-expanded={estaAberto}
                    aria-controls={`faq-resposta-${index}`}
                    className="group flex min-h-16 w-full cursor-pointer items-center justify-between gap-5 py-4 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
                  >
                    <span
                      className={`text-sm leading-snug font-semibold transition-colors duration-200 ${
                        estaAberto ? "text-primary" : "text-white group-hover:text-primary"
                      }`}
                    >
                      {item.pergunta}
                    </span>

                    <ChevronDown
                      aria-hidden="true"
                      className={`h-4 w-4 shrink-0 text-primary transition-transform duration-200 motion-reduce:transition-none ${
                        estaAberto ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {/* Resposta com abertura suave */}
                  <div
                    id={`faq-resposta-${index}`}
                    aria-hidden={!estaAberto}
                    className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out motion-reduce:transition-none ${
                      estaAberto ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                    }`}
                  >
                    <div className="min-h-0 overflow-hidden">
                      <p className="max-w-[600px] pb-6 pr-6 text-sm leading-snug text-[#BDCADB]">
                        {item.resposta}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
