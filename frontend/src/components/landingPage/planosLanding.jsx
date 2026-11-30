import { SeletorPlanos } from "@/components/seletorPlanos";

export function PlanosLanding() {
  return (
    <section id="planos" aria-labelledby="planos-titulo" className="scroll-mt-24 text-wisen-titulo">
      <h2
        id="planos-titulo"
        className="mb-8 text-center text-[clamp(2rem,3.6vw,3rem)] font-bold leading-[1.12] tracking-[-0.04em]"
      >
        Escolha seu plano e{" "}
        <span className="whitespace-nowrap underline [text-decoration-skip-ink:none] decoration-wisen-destaque decoration-[0.14em] underline-offset-[0.12em]">
          comece já
        </span>
      </h2>
      <SeletorPlanos planoInicial="pro" />
    </section>
  );
}
