"use client";

import { useLayoutEffect, useRef } from "react";
import { SeletorPlanos } from "@/components/seletorPlanos";
import plansStyles from "./planosLanding.module.css";

export function PlanosLanding() {
  const underlineRef = useRef(null);

  useLayoutEffect(() => {
    const underline = underlineRef.current;
    if (typeof IntersectionObserver !== "function") {
      delete underline.dataset.draw;
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) {
          underline.dataset.draw = "pending";
        } else if (entry.intersectionRatio >= 0.5) {
          underline.dataset.draw = "playing";
        }
      },
      { threshold: [0, 0.5] },
    );

    observer.observe(underline);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      id="planos"
      aria-labelledby="planos-titulo"
      className="scroll-mt-24 pb-[clamp(3.25rem,9vw,9rem)] text-wisen-titulo"
    >
      <h2
        id="planos-titulo"
        data-scroll-reveal=""
        className="mb-8 text-center font-(family-name:--landing-display-font) text-[clamp(2rem,3.6vw,3rem)] leading-[1.12] font-normal tracking-[-0.025em]"
      >
        Escolha seu plano e{" "}
        <span ref={underlineRef} className={plansStyles.underline} data-draw="pending">
          comece já
          <span aria-hidden="true" className={plansStyles.stroke} />
          <span aria-hidden="true" className={plansStyles.returnStroke} />
        </span>
      </h2>
      <div className={plansStyles.plans}>
        <SeletorPlanos
          planoInicial="pro"
          revealOnScroll
          planTitleClassName="font-(family-name:--landing-display-font) text-3xl leading-tight font-normal tracking-[-0.025em]"
        />
      </div>
    </section>
  );
}
