import { BookOpen } from "lucide-react";
import Image from "next/image";
import Link from "@/components/demo/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { imagensConceitos } from "@/data/imagensConceitos";

function getStatusStyles(status) {
  if (!status) {
    return { badge: "border-wisen-borda bg-card text-wisen-texto-forte", ponto: "bg-slate-400" };
  }
  if (status === "Dominado") {
    return {
      badge: "border-emerald-200 dark:border-emerald-800 bg-card text-wisen-texto-forte",
      ponto: "bg-emerald-500",
      porcentagem: "text-emerald-600 dark:text-emerald-300",
      barra: "bg-emerald-500",
    };
  }

  if (status === "Lacuna") {
    return {
      badge: "border-red-200 dark:border-red-800 bg-card text-wisen-texto-forte",
      ponto: "bg-red-500",
      porcentagem: "text-red-500 dark:text-red-300",
      barra: "bg-red-500",
    };
  }

  return {
    badge: "border-amber-200 bg-card text-wisen-texto-forte",
    ponto: "bg-amber-400",
    porcentagem: "text-amber-500",
    barra: "bg-amber-400",
  };
}

export function CardConceito({
  href,
  titulo,
  descricao,
  status,
  progresso,
  ultimaRevisao,
  readOnly,
}) {
  const imagem = Object.hasOwn(imagensConceitos, titulo) ? imagensConceitos[titulo] : null;
  const estilos = getStatusStyles(status);

  return (
    <Card className="wisen-panel relative flex h-full flex-col gap-0 overflow-hidden p-0 shadow-none transition-shadow hover:shadow-md">
      {/* Imagem do conceito */}
      <div className="relative h-32 w-full shrink-0 overflow-hidden">
        {imagem ? (
          <Image
            src={imagem}
            alt=""
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 25vw"
            className="object-cover"
          />
        ) : (
          <div className="grid h-full place-items-center bg-wisen-superficie text-wisen-texto-suave">
            <BookOpen aria-hidden="true" size={28} />
          </div>
        )}

        {!readOnly && (
          <Badge
            className={`absolute top-3 left-3 rounded-full border px-3 py-1 text-[11px] font-medium shadow-sm ${estilos.badge}`}
          >
            <span className={`mr-1.5 h-2 w-2 rounded-full ${estilos.ponto}`} />
            {status ?? "Ainda não avaliado"}
          </Badge>
        )}
      </div>

      {/* Informações do conceito */}
      <CardContent className="flex flex-1 flex-col p-4">
        <h3 className="text-[18px] leading-6 font-semibold tracking-tight text-wisen-titulo">
          <Link href={href} className="after:absolute after:inset-0">
            {titulo}
          </Link>
        </h3>

        {descricao && (
          <p className="mt-2 text-[14px] leading-[18px] text-wisen-texto-suave">{descricao}</p>
        )}

        {/* Progresso e última revisão */}
        {!readOnly && (
          <div className="mt-auto pt-5">
            {progresso != null && (
              <>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[12px] text-wisen-texto-suave">Seu nível de domínio</span>
                  <span className="text-[13px] font-semibold text-wisen-titulo">{progresso}%</span>
                </div>
                <div
                  aria-hidden="true"
                  className="h-2 w-full overflow-hidden rounded-full bg-muted"
                >
                  <div
                    className={`h-full rounded-full ${estilos.barra}`}
                    style={{ width: `${progresso}%` }}
                  />
                </div>
              </>
            )}

            <div className="mt-4 flex items-center gap-2 border-t border-wisen-borda pt-3 text-[12px] text-wisen-texto-suave">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="h-4 w-4 shrink-0"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>

              {ultimaRevisao ? (
                <span>
                  Última revisão em{" "}
                  <time dateTime={ultimaRevisao}>
                    {new Date(ultimaRevisao).toLocaleDateString("pt-BR")}
                  </time>
                </span>
              ) : (
                <span>Nenhuma revisão registrada</span>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
