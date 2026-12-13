"use client";

import { Monitor, Moon, Palette, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { ProfileSection } from "@/components/perfil/profileSection";
import {
  defaultPalette,
  getPalette,
  getTheme,
  palettes,
  setPalette,
  setTheme,
  subscribeToTheme,
} from "@/lib/theme";

const modes = [
  { value: "light", label: "Claro", icon: Sun },
  { value: "dark", label: "Escuro", icon: Moon },
  { value: "system", label: "Sistema", icon: Monitor },
];

const getServerTheme = () => "system";
const getServerPalette = () => defaultPalette;
const optionClassName =
  "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-wisen-borda px-3 py-2 text-sm text-wisen-titulo hover:bg-wisen-hover has-checked:border-ring has-checked:bg-accent has-checked:font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring";

export function AppearanceCard() {
  const theme = useSyncExternalStore(subscribeToTheme, getTheme, getServerTheme);
  const palette = useSyncExternalStore(subscribeToTheme, getPalette, getServerPalette);

  return (
    <ProfileSection
      icon={Palette}
      title="Aparência"
      description="Escolha o tema e as cores da interface neste navegador."
    >
      <div className="grid gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-semibold text-wisen-titulo">Tema</legend>
          <div className="grid gap-2 min-[400px]:grid-cols-3">
            {modes.map(({ value, label, icon: Icon }) => (
              <label key={value} className={optionClassName}>
                <input
                  className="sr-only"
                  type="radio"
                  name="appearance-theme"
                  value={value}
                  checked={theme === value}
                  onChange={() => setTheme(value)}
                />
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-semibold text-wisen-titulo">Paleta de cores</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {palettes.map(({ value, label, name }) => (
              <label key={value} className={optionClassName}>
                <input
                  className="sr-only"
                  type="radio"
                  name="appearance-palette"
                  value={value}
                  checked={palette === value}
                  onChange={() => setPalette(value)}
                />
                <span
                  aria-hidden="true"
                  data-palette={value}
                  className="inline-flex h-4 w-7 shrink-0 overflow-hidden rounded-full border border-current/15"
                >
                  <span className="w-1/2 bg-[var(--palette-base)]" />
                  <span className="w-1/2 bg-[var(--palette-highlight)]" />
                </span>
                <span>{name ? `${name} · ${label}` : label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </ProfileSection>
  );
}
