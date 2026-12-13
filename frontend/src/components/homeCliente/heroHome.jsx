"use client";

import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { HomeBanner } from "@/components/app/homeBanner";
import Link from "@/components/demo/link";
import { usePublicDemo } from "@/components/demo/mode";
import { requisitar } from "@/services/api";

export default function HeroHome() {
  const publicDemo = usePublicDemo();
  const [name, setName] = useState("");

  useEffect(() => {
    if (publicDemo) return;
    async function loadName() {
      try {
        const data = await requisitar("/auth/session");
        setName(data.user?.name?.trim() ?? "");
      } catch {
        setName("");
      }
    }
    const onProfileUpdated = (event) => setName(event.detail.name.trim());
    window.addEventListener("wisen:profile-updated", onProfileUpdated);
    loadName();
    return () => window.removeEventListener("wisen:profile-updated", onProfileUpdated);
  }, [publicDemo]);

  return (
    <HomeBanner
      eyebrow={
        publicDemo ? "Demonstração do Wisen" : name ? `Olá, ${name}` : "Seu espaço de aprendizado"
      }
      title="Suas notícias."
      highlight="Seu aprendizado."
      description="Acompanhe os acontecimentos do mundo e evolua seu conhecimento de forma personalizada."
    >
      <Link
        href="/paginaExplorar"
        className="group inline-flex items-center justify-center mt-5 h-10 rounded-lg bg-wisen-destaque-suave px-6 font-semibold text-wisen-texto dark:text-primary-foreground shadow-none transition-all hover:-translate-y-0.5 hover:bg-wisen-destaque hover:shadow-md active:translate-y-0"
      >
        Explorar notícias
        <ArrowRight
          className="ml-3 shrink-0 transition-transform group-hover:translate-x-1"
          size={16}
          aria-hidden="true"
        />
      </Link>
    </HomeBanner>
  );
}
