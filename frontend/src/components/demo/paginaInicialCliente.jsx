import { ArrowRight } from "lucide-react";
import { Feedback } from "@/components/app/feedback";
import Link from "@/components/demo/link";
import { Footer } from "@/components/footer";
import { ConnectionsBackground } from "@/components/homeCliente/connectionsBackground";
import HeroHome from "@/components/homeCliente/heroHome";
import { HomeClientNavigation } from "@/components/homeCliente/homeClientNavigation";
import ListaNoticias from "@/components/homeCliente/listaNoticias";
import PainelRevisoes from "@/components/homeCliente/painelRevisoes";
import ResumoLeituras from "@/components/homeCliente/resumoLeituras";
import HomeFeed from "@/components/platform/homeFeed";

export default function Home({ previewNews }) {
  const preview = previewNews !== undefined;
  return (
    <div className="min-h-screen">
      <HomeClientNavigation />
      <main className="relative isolate min-h-screen min-w-0 pt-[76px] bg-wisen-superficie font-[family-name:var(--font-geist-sans)] sm:ml-[76px] lg:ml-[240px]">
        <ConnectionsBackground />
        <div className="relative z-10 mx-auto w-full max-w-[1600px]">
          <div className="wisen-container pt-7">
            <HeroHome />
          </div>

          <div className="wisen-container space-y-8 pt-7 pb-12">
            {/* Seu feed de hoje */}
            <section>
              <div className="mb-5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-4">
                  <span className="h-[2px] w-6 bg-wisen-destaque" />

                  <h2 className="text-[23px] font-semibold tracking-tight text-wisen-titulo">
                    Seu feed de hoje
                  </h2>
                </div>

                <Link
                  href="/paginaExplorar"
                  data-wisen-hover="preserve"
                  className="group inline-flex cursor-pointer items-center text-xs font-medium text-wisen-link transition-colors hover:text-wisen-link-hover focus-visible:text-wisen-link-hover"
                >
                  Ver todas
                  <ArrowRight
                    size={16}
                    aria-hidden="true"
                    className="ml-2 shrink-0 text-wisen-destaque-texto transition-[color,transform] group-hover:translate-x-1 group-hover:text-wisen-link-hover group-focus-visible:text-wisen-link-hover"
                  />
                </Link>
              </div>

              {!preview ? (
                <HomeFeed />
              ) : previewNews?.length ? (
                <ListaNoticias
                  items={previewNews}
                  className="grid grid-cols-1 gap-4 md:grid-cols-3"
                />
              ) : (
                <Feedback
                  title={previewNews ? "Nenhuma notícia publicada" : "Notícias indisponíveis"}
                  description={
                    previewNews
                      ? "Novas notícias aparecerão aqui quando estiverem disponíveis."
                      : "Tente novamente em instantes."
                  }
                />
              )}
            </section>

            {!preview && <ResumoLeituras />}

            {/* Revisões de hoje */}
            <PainelRevisoes />
          </div>
        </div>
      </main>
      <Footer variant="cliente" />
    </div>
  );
}
