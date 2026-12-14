import Link from "next/link";
import { WisenLogo } from "@/components/app/wisenLogo";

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
          <div className="border-t border-wisen-borda pt-6">
            <p className="text-[11px]">© 2026 Wisen. Todos os direitos reservados.</p>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer className="px-6 sm:px-10 md:px-14">
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t border-white/10 py-4">
        <Link
          href="/"
          aria-label="Wisen, página inicial"
          className="inline-flex min-h-11 items-center gap-2 rounded-sm font-(family-name:--landing-display-font) text-2xl leading-none font-normal text-[#f8f2e5] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
        >
          <WisenLogo alt="" width={28} height={26} className="h-auto w-7 shrink-0" />
          <span>Wisen</span>
        </Link>
        <p className="text-xs text-[#bdcadb]">© 2026 Wisen. Todos os direitos reservados.</p>
      </div>
    </footer>
  );
}
