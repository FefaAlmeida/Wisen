import Image from "next/image";
import { Card, CardContent } from "@/components/ui/card";

const formatarPorcentagem = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

export default function CardInteresse({
  imagem,
  titulo,
  porcentagem,
  cor,
  incluiLeiturasSemTema = false,
}) {
  const baseLeituras = incluiLeiturasSemTema ? "leituras" : "leituras com tema";
  return (
    <Card className="group relative isolate h-full min-h-[180px] min-w-0 sm:min-h-[190px] overflow-hidden rounded-2xl border border-white/20 bg-wisen-banner-start p-0 shadow-[0_12px_30px_-18px_rgba(16,26,64,0.55)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_38px_-16px_rgba(16,26,64,0.5)]">
      <div className="absolute inset-0">
        <Image
          src={imagem}
          alt=""
          fill
          sizes="(min-width: 900px) 25vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition-transform duration-700 group-hover:scale-105"
        />
      </div>

      <div className="absolute inset-0 bg-gradient-to-t from-wisen-banner-start/95 via-wisen-banner-start/40 to-wisen-banner-start/10" />

      <CardContent className="relative flex min-h-[180px] sm:min-h-[190px] flex-col justify-between gap-0 px-4 py-4 sm:px-5 sm:py-5">
        <div className="flex items-start justify-end gap-3">
          <span
            className="rounded-full border border-white/25 bg-wisen-banner-start/35 px-3 py-1.5 text-sm font-semibold backdrop-blur-md"
            style={{ color: cor }}
          >
            {formatarPorcentagem.format(porcentagem)}%
          </span>
        </div>

        <div>
          <h3 className="line-clamp-2 text-base leading-tight font-semibold text-white sm:text-lg">
            {titulo}
          </h3>
          <p className="mt-1 text-xs text-white/75 sm:text-sm">das suas {baseLeituras}</p>

          <div
            role="progressbar"
            aria-label={`Participação de ${titulo} nas ${baseLeituras}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={porcentagem}
            className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/25"
          >
            <div
              className="h-full rounded-full transition-[width] duration-500"
              style={{ width: `${porcentagem}%`, backgroundColor: cor }}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
