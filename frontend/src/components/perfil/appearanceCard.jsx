"use client";

import { Check, Monitor, Moon, Palette, Sun } from "lucide-react";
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
const optionFocus =
  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring";

export function AppearanceCard() {
  const theme = useSyncExternalStore(subscribeToTheme, getTheme, getServerTheme);
  const palette = useSyncExternalStore(subscribeToTheme, getPalette, getServerPalette);

  return (
    <ProfileSection
      icon={Palette}
      title="Aparência"
      description="Escolha o tema e as cores da interface neste navegador."
    >
      <div className="@container grid gap-5">
        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-semibold text-wisen-titulo">Tema</legend>
          <div className="grid w-full max-w-sm grid-cols-3 gap-1 rounded-xl bg-wisen-superficie p-1">
            {modes.map(({ value, label, icon: Icon }) => (
              <label
                key={value}
                className={`flex min-h-11 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-transparent px-1.5 py-1.5 text-xs font-medium text-wisen-texto-suave hover:text-wisen-titulo has-checked:border-ring has-checked:bg-card has-checked:text-wisen-titulo @xs:flex-row @xs:gap-2 ${optionFocus}`}
              >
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
          <div className="grid grid-cols-2 gap-2.5 @3xl:grid-cols-4">
            {palettes.map(({ value, label, name }) => (
              <label
                key={value}
                className={`group relative flex min-w-0 cursor-pointer flex-col gap-2 rounded-xl border border-wisen-borda p-2 text-wisen-titulo hover:bg-wisen-superficie has-checked:border-ring has-checked:bg-accent @xs:p-2.5 ${optionFocus}`}
              >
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
                  className="relative flex h-11 overflow-hidden rounded-lg border border-current/15"
                >
                  <span className="flex w-1/2 items-center bg-(--palette-base) pl-2 text-[10px] font-semibold text-white">
                    {name}
                  </span>
                  <span className="w-1/2 bg-(--palette-highlight)" />
                  <span className="absolute top-1/2 right-1.5 hidden size-5 -translate-y-1/2 items-center justify-center rounded-full bg-(--palette-base) text-white group-has-checked:flex">
                    <Check className="size-3.5" strokeWidth={2.5} />
                  </span>
                </span>
                <span className="text-xs leading-snug font-medium">
                  {name && <span className="sr-only">{name} · </span>}
                  {label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </ProfileSection>
  );
}
