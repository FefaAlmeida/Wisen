"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { useId, useRef } from "react";
import { WisenLogo } from "@/components/app/wisenLogo";
import styles from "./landingNavbar.module.css";

const navigationLinks = [
  { href: "/#sobre", label: "Sobre" },
  { href: "/#funcionalidades", label: "Como funciona" },
  { href: "/#depoimentos", label: "Depoimentos" },
  { href: "/#planos", label: "Planos" },
  { href: "/#noticias", label: "Notícias" },
  { href: "/#faq", label: "Perguntas frequentes" },
];

const sectionLinkClass =
  "text-sm font-medium text-[#f8f2e5] hover:text-[#f3dfac] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f3dfac]";

export function LandingNavbar({ headerRef }) {
  const menuId = useId();
  const menuRef = useRef(null);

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
          className="flex min-h-10 items-center gap-2 transition-opacity duration-200 hover:opacity-90 sm:min-h-12"
        >
          <WisenLogo alt="" width={28} height={26} className="h-auto w-7 shrink-0" />
          <span className="font-(family-name:--landing-display-font) text-2xl leading-none font-normal text-[#f8f2e5]">
            Wisen
          </span>
        </Link>

        <nav
          aria-label="Navegação da plataforma"
          className="flex items-center justify-between gap-2"
        >
          <button
            type="button"
            aria-label="Abrir menu"
            popoverTarget={menuId}
            className={`${sectionLinkClass} grid size-10 place-items-center rounded-full lg:hidden`}
          >
            <Menu aria-hidden="true" className="size-5" />
          </button>
          <ul
            ref={menuRef}
            id={menuId}
            popover="auto"
            className="pointer-events-auto fixed inset-auto top-20 right-4 m-0 max-h-[calc(100dvh-6rem)] w-56 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border border-white/20 bg-wisen-sidebar p-2 shadow-xl sm:right-6 lg:hidden"
          >
            {navigationLinks.map(({ href, label }) => (
              <li key={href}>
                <Link
                  href={href}
                  className={`${sectionLinkClass} flex min-h-11 items-center rounded-lg px-3`}
                  onClick={() => menuRef.current.hidePopover()}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>

          <Link
            href="/auth"
            className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-[0_12px_20px_-12px_rgba(232,225,145,0.9)] transition-all duration-200 hover:bg-wisen-hover dark:hover:bg-wisen-destaque"
          >
            Entrar
          </Link>
        </nav>
      </div>
    </header>
  );
}
