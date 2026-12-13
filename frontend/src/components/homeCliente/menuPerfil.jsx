"use client";

import { LogOut, UserRound } from "lucide-react";
import NextLink from "next/link";
import { useEffect, useRef, useState } from "react";
import Link from "@/components/demo/link";
import { usePublicDemo } from "@/components/demo/mode";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "@/lib/toast";
import { requisitar } from "@/services/api";

export default function MenuPerfil({ profileHref = "/paginaPerfil" }) {
  const publicDemo = usePublicDemo();
  const [profile, setProfile] = useState(null);
  useEffect(() => {
    if (publicDemo) return;
    const controller = new AbortController();
    requisitar("/auth/profile", { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setProfile(data);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [publicDemo]);
  const initials =
    profile?.user.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toLocaleUpperCase("pt-BR") || "?";
  const [aberto, setAberto] = useState(false);
  const [saindo, setSaindo] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!aberto) return;

    function fecharAoClicarFora(event) {
      if (!menuRef.current?.contains(event.target)) setAberto(false);
    }

    document.addEventListener("click", fecharAoClicarFora, true);
    return () => document.removeEventListener("click", fecharAoClicarFora, true);
  }, [aberto]);

  async function sair() {
    if (saindo) return;

    setSaindo(true);

    try {
      await requisitar("/auth/logout", {
        method: "POST",
      });

      window.location.assign("/auth");
    } catch (error) {
      console.error("Erro ao sair:", error);
      toast.error("Não foi possível sair da conta.");
      setSaindo(false);
    }
  }

  if (publicDemo) {
    return (
      <NextLink
        href="/auth"
        target="_top"
        className="inline-flex h-9 items-center rounded-full bg-wisen-destaque-suave px-4 text-xs font-semibold text-[#263551] hover:bg-wisen-destaque"
      >
        Entrar
      </NextLink>
    );
  }

  return (
    <div ref={menuRef} className="relative z-50 shrink-0">
      <button
        type="button"
        onClick={() => setAberto((atual) => !atual)}
        aria-label="Abrir menu do perfil"
        aria-expanded={aberto}
        className="flex size-9 cursor-pointer items-center justify-center rounded-full bg-wisen-destaque-suave text-[11px] font-semibold text-[#263551] shadow-sm transition-colors hover:bg-wisen-destaque"
      >
        <Avatar className="size-9">
          <AvatarImage src={profile?.avatarDataUrl || undefined} alt="" />
          <AvatarFallback className="bg-transparent text-[#263551]">{initials}</AvatarFallback>
        </Avatar>
      </button>

      {aberto && (
        <div className="absolute right-0 top-12 z-[100] w-56 rounded-lg border border-wisen-borda bg-card p-2 shadow-xl">
          <div className="px-3 py-2">
            <p className="text-sm font-semibold text-wisen-titulo">Minha conta</p>
            <p className="text-xs text-wisen-texto-suave">Gerencie seu perfil</p>
          </div>

          <div className="my-2 h-px bg-muted" />

          <Link
            href={profileHref}
            className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm text-wisen-link hover:bg-wisen-hover focus-visible:bg-wisen-hover"
          >
            <UserRound size={16} />
            Meu perfil
          </Link>

          <div className="my-2 h-px bg-muted" />

          <button
            type="button"
            onClick={sair}
            disabled={saindo}
            className="flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm text-red-600 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/70 disabled:opacity-50"
          >
            <LogOut size={16} />
            {saindo ? "Saindo..." : "Sair da conta"}
          </button>
        </div>
      )}
    </div>
  );
}
