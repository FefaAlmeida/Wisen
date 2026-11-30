import Image from "next/image";
import Link from "next/link";

export function Footer({
  variant = "plataforma",
  background = "bg-wisen-superficie",
  sidebarOffset = variant === "cliente",
}) {
  if (variant === "cliente" || variant === "admin") {
    return (
      <footer
        className={`relative z-10 w-full ${background} text-[#607092} ${
          sidebarOffset ? "sm:ml-[76px] sm:w-auto lg:ml-[240px]" : ""
        }`}
      >
        <div className="mx-auto max-w-7xl px-6 py-7 text-center md:px-8">
          <div className="border-t border-[#DCE3ED] pt-6">
            <p className="text-[11px]">© 2026 Wisen. Todos os direitos reservados.</p>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer className="px-6 py-10 text-wisen-texto-forte sm:px-10 md:px-14 md:py-14">
      <div className="mx-auto max-w-[1360px]">
        {/* Grade Principal de Conteúdo */}
        <div className="flex flex-col justify-between gap-8 md:flex-row md:gap-16">
          {/* Coluna 1: Marca & Resumo do Sistema */}
          <div className="max-w-[420px] space-y-4">
            <Link
              href="/"
              aria-label="Wisen, página inicial"
              className="inline-flex items-center gap-4 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-wisen-titulo"
            >
              <Image
                src="/logoWisen-simbolo-transparente.png"
                alt=""
                width={40}
                height={37}
                className="h-auto w-10 shrink-0 invert-[.85] hue-rotate-180 saturate-150"
              />
              <span className="text-[2rem] font-bold tracking-[-0.06em] text-wisen-titulo">
                Wisen
              </span>
            </Link>
            <p className="text-base leading-[1.75]">
              Notícias, conceitos e revisões para entender melhor o mundo e acompanhar seu
              aprendizado.
            </p>
          </div>

          <nav aria-label="Conheça o Wisen" className="space-y-4 md:min-w-[200px] md:pt-1">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-wisen-titulo">
              Conheça o Wisen
            </h4>
            <ul className="space-y-3 text-sm">
              <li>
                <Link
                  href="/auth"
                  className="rounded-sm transition-colors hover:text-wisen-titulo hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-wisen-titulo"
                >
                  Criar conta
                </Link>
              </li>
              <li>
                <Link
                  href="/#sobre"
                  className="rounded-sm transition-colors hover:text-wisen-titulo hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-wisen-titulo"
                >
                  Como funciona
                </Link>
              </li>
              <li>
                <Link
                  href="/#faq"
                  className="rounded-sm transition-colors hover:text-wisen-titulo hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-wisen-titulo"
                >
                  Perguntas frequentes
                </Link>
              </li>
            </ul>
          </nav>
        </div>

        <div className="mt-8 border-t border-wisen-titulo/15 pt-5 text-xs text-wisen-texto-suave">
          <p>© 2026 Wisen. Todos os direitos reservados.</p>
        </div>
      </div>
    </footer>
  );
}
