import localFont from "next/font/local";
import { Footer } from "@/components/footer";
import { ApresentacaoLanding } from "@/components/landingPage/apresentacaoLanding";
import { BannerImpacto } from "@/components/landingPage/bannerImpacto";
import { DepoimentosLanding } from "@/components/landingPage/depoimentosLanding";
import { HeroLanding } from "@/components/landingPage/heroLanding";
import { LandingPlanet } from "@/components/landingPage/landingPlanet";
import { LandingScrollReveal } from "@/components/landingPage/landingScrollReveal";
import { NoticiasLanding } from "@/components/landingPage/noticiasLanding";
import { PerguntasFrequentes } from "@/components/landingPage/perguntasFrequentes";
import { PlanosLanding } from "@/components/landingPage/planosLanding";
import { RecursosLanding } from "@/components/landingPage/recursosLanding";

const displayFont = localFont({
  src: [
    {
      path: "../components/landingPage/fonts/instrument-serif-regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../components/landingPage/fonts/instrument-serif-italic.woff2",
      weight: "400",
      style: "italic",
    },
  ],
  adjustFontFallback: "Times New Roman",
  variable: "--landing-display-font",
});

export default function PaginaLanding() {
  return (
    <LandingScrollReveal
      className={`${displayFont.variable} relative isolate min-h-screen overflow-x-clip bg-wisen-landing text-foreground [--wisen-landing:#080e19] selection:bg-wisen-selecao selection:text-[#101A40]`}
    >
      <main className="relative flex w-full flex-col gap-24 md:gap-32 lg:gap-36">
        <HeroLanding />
        <div className="mx-auto grid w-full max-w-[1360px] items-center gap-8 px-5 sm:px-8 lg:grid-cols-2 lg:px-10 xl:px-12">
          <ApresentacaoLanding />
          <LandingPlanet />
        </div>
        <BannerImpacto />

        <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-[inherit] px-4 sm:px-6 lg:px-10 xl:px-12">
          <RecursosLanding />
          <div className="relative -mx-[calc(50vw-50%)] w-screen px-4 sm:px-6 lg:px-10 xl:px-12">
            <div className="mx-auto max-w-[1360px]">
              <DepoimentosLanding />
            </div>
          </div>
          <PlanosLanding />
          <PerguntasFrequentes />
        </div>
        <NoticiasLanding />
      </main>

      <div className="relative" data-scroll-reveal="">
        <Footer />
      </div>
    </LandingScrollReveal>
  );
}
