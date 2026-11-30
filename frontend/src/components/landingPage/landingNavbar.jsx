import Image from "next/image";
import Link from "next/link";
import styles from "./landingNavbar.module.css";

export function LandingNavbar({ headerRef }) {
  return (
    <header
      ref={headerRef}
      className="pointer-events-none fixed inset-x-0 top-0 z-20 px-4 pt-4 sm:px-6 lg:px-8 xl:px-12"
    >
      <div
        className={`${styles.surface} pointer-events-auto mx-auto flex max-w-[1320px] items-center justify-between gap-4 rounded-3xl px-4 py-2 sm:px-5 md:rounded-full lg:px-6`}
      >
        <Link
          href="/"
          aria-label="Wisen, página inicial"
          className="flex min-h-10 items-center gap-2.5 transition-opacity duration-200 hover:opacity-90 sm:min-h-12"
        >
          <Image
            src="/logoWisen-simbolo-transparente.png"
            alt=""
            width={28}
            height={26}
            className="h-auto w-7 shrink-0"
          />
          <span className="text-2xl font-bold leading-none tracking-[-0.06em] text-white">
            Wisen
          </span>
        </Link>

        <nav
          aria-label="Navegação da plataforma"
          className="flex items-center justify-between gap-2"
        >
          <Link
            href="/auth"
            className="rounded-full bg-[#E8E191] px-4 py-2 text-sm font-semibold text-[#101A40] shadow-[0_12px_20px_-12px_rgba(232,225,145,0.9)] transition-all duration-200 hover:bg-wisen-hover"
          >
            Entrar
          </Link>
        </nav>
      </div>
    </header>
  );
}
