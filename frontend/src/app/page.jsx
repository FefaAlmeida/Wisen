import { Footer } from "@/components/footer";
import { ApresentacaoLanding } from "@/components/landingPage/apresentacaoLanding";
import { BannerImpacto } from "@/components/landingPage/bannerImpacto";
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
    <LandingScrollReveal className={landingClassName}>
      <main className="relative flex w-full flex-col gap-24 md:gap-32 lg:gap-36">
        <LandingIntro>
          <ApresentacaoLanding />
        </LandingIntro>
        <BannerImpacto />
        <div className="flex flex-col gap-6 md:gap-10">
          <RecursosLanding />

          <div className="isolate mx-auto flex w-full max-w-[1360px] flex-col gap-24 px-4 sm:px-6 md:gap-32 lg:gap-36 lg:px-10 xl:px-12">
            <div className="relative -mx-[calc(50vw-50%)] w-screen px-4 sm:px-6 lg:px-10 xl:px-12">
              <div className="mx-auto max-w-[1360px]">
                <DepoimentosLanding />
              </div>
            </div>
            <PlanosLanding />
          </div>
        </div>
        <NoticiasLanding />
        <PerguntasFrequentes />
      </main>

      <div className="relative" data-scroll-reveal="">
        <Footer />
      </div>
    </LandingScrollReveal>
  );
}
