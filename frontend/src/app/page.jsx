import { Footer } from "@/components/footer";
import { ApresentacaoLanding } from "@/components/landingPage/apresentacaoLanding";
import { DepoimentosLanding } from "@/components/landingPage/depoimentosLanding";
import { LandingIntro } from "@/components/landingPage/landingIntro";
import { LandingScrollReveal } from "@/components/landingPage/landingScrollReveal";
import { landingClassName } from "@/components/landingPage/landingTheme";
import { NoticiasLanding } from "@/components/landingPage/noticiasLanding";
import { PerguntasFrequentes } from "@/components/landingPage/perguntasFrequentes";
import { PlanosLanding } from "@/components/landingPage/planosLanding";
import { RecursosLanding } from "@/components/landingPage/recursosLanding";

export default function PaginaLanding() {
  return (
    <LandingScrollReveal
      className={`${landingClassName} [--landing-gap:6rem] md:[--landing-gap:8rem] lg:[--landing-gap:9rem]`}
    >
      <main className="relative flex w-full flex-col gap-(--landing-gap)">
        <LandingIntro>
          <ApresentacaoLanding />
        </LandingIntro>
        <RecursosLanding />

        <div className="relative isolate flex flex-col gap-(--landing-gap)">
          <div className="relative isolate px-4 sm:px-6 lg:px-10 xl:px-12">
            <div className="mx-auto max-w-[1360px]">
              <DepoimentosLanding />
            </div>
          </div>
          <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-10 xl:px-12">
            <PlanosLanding />
          </div>
          <NoticiasLanding />
        </div>
        <PerguntasFrequentes />
      </main>

      <div className="relative mt-[calc(var(--landing-gap)+0.25rem)]" data-scroll-reveal="">
        <Footer />
      </div>
    </LandingScrollReveal>
  );
}
