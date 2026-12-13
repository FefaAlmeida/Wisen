import { Check, Plus, Search, Tags, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  ProfileSection,
  profileInput,
  profileInputIcon,
  profileSaveAction,
} from "./profileSection";

function normalize(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function InterestsCard({
  categories = [],
  interests,
  onToggle,
  onSave,
  saving,
  hasChanges,
  minimumSelections = 3,
  showSaveControls = true,
  systemColors = false,
  embedded = false,
  selectionTiles = false,
  showSearch = true,
}) {
  const [search, setSearch] = useState("");
  const searchTerm = normalize(search);
  const visibleTags = categories.filter((tag) => normalize(tag).includes(searchTerm));
  const selectedTags = categories.filter((tag) => interests.includes(tag));
  const canSave = new Set(interests).size >= minimumSelections;
  const Container = embedded ? Card : ProfileSection;

  return (
    <Container
      {...(!embedded && {
        icon: Tags,
        title: "Interesses",
        description: `Escolha pelo menos ${minimumSelections} áreas para personalizar suas notícias e seu conhecimento.`,
      })}
      className={
        embedded
          ? "@container/interesses gap-4 overflow-visible rounded-none bg-transparent py-0 shadow-none ring-0 [--card-spacing:0px]"
          : systemColors && !showSaveControls
            ? "bg-wisen-superficie"
            : undefined
      }
    >
      <CardContent className={embedded ? "gap-4" : "gap-4 px-0"}>
        {showSearch && (
          <div className="relative">
            <Search
              aria-hidden="true"
              className={`${profileInputIcon} ${
                systemColors ? "text-wisen-texto-suave" : "text-slate-400"
              }`}
            />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar temas..."
              aria-label="Buscar temas de interesse"
              className={
                selectionTiles
                  ? profileInput
                  : `h-11 rounded-xl border pl-9 text-sm focus-visible:ring-wisen-destaque ${
                      systemColors
                        ? "border-wisen-borda bg-wisen-superficie text-wisen-titulo"
                        : "border-slate-200 dark:border-wisen-borda bg-slate-50 dark:bg-muted text-wisen-texto-forte"
                    }`
              }
            />
          </div>
        )}

        {selectionTiles ? (
          <div className="flex flex-wrap gap-2">
            {visibleTags.map((tag) => {
              const selected = interests.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={selected}
                  disabled={saving}
                  onClick={() => onToggle(tag)}
                  className={`flex min-h-12 min-w-0 items-center justify-between gap-2 rounded-xl border px-3 py-3 text-left text-[13px] leading-5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60 ${selected ? "border-wisen-destaque bg-accent text-accent-foreground" : "border-wisen-borda bg-card text-wisen-link hover:border-wisen-destaque hover:bg-wisen-hover"}`}
                >
                  <span className="min-w-0 break-words font-medium">{tag}</span>
                  <span
                    aria-hidden="true"
                    className={`flex size-5 shrink-0 items-center justify-center rounded-full border ${selected ? "border-wisen-acao bg-wisen-acao text-primary" : "border-wisen-borda bg-wisen-superficie text-wisen-texto-suave"}`}
                  >
                    {selected ? (
                      <Check className="size-3" strokeWidth={2.5} />
                    ) : (
                      <Plus className="size-3" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-wrap gap-2 pt-1">
            {/* Tags Selecionadas */}
            {selectedTags
              .filter((tag) => normalize(tag).includes(searchTerm))
              .map((tag) => (
                <button
                  type="button"
                  key={tag}
                  onClick={() => onToggle(tag)}
                  disabled={saving}
                  aria-pressed={true}
                  className={`${embedded ? "min-h-11 px-4 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wisen-titulo" : "min-h-10 px-3 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wisen-titulo"} inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-none py-1.5 font-semibold transition-colors ${
                    systemColors
                      ? "bg-wisen-destaque-suave text-wisen-titulo dark:text-primary-foreground hover:bg-wisen-destaque"
                      : "bg-wisen-destaque-suave text-[#2B333F] hover:bg-wisen-destaque"
                  }`}
                >
                  {tag}
                  <X className="h-3 w-3 text-primary-foreground" />
                </button>
              ))}

            {/* Tags Disponíveis */}
            {visibleTags
              .filter((tag) => !interests.includes(tag))
              .map((tag) => (
                <button
                  type="button"
                  key={tag}
                  onClick={() => onToggle(tag)}
                  disabled={saving}
                  aria-pressed={false}
                  className={`${embedded ? "min-h-11 px-4 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wisen-titulo" : "min-h-10 px-3 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wisen-titulo"} inline-flex cursor-pointer items-center gap-1.5 rounded-xl border py-1.5 font-normal transition-colors ${
                    systemColors
                      ? `border-wisen-borda bg-wisen-superficie ${embedded ? "text-wisen-titulo" : "text-wisen-texto-suave"} hover:bg-muted`
                      : "border-slate-200 dark:border-wisen-borda bg-slate-50/80 dark:bg-muted/80 text-[#2B333F]/80 dark:text-wisen-texto-forte hover:bg-slate-100 dark:hover:bg-accent"
                  }`}
                >
                  {tag}
                  <Plus
                    className={`h-3 w-3 ${systemColors ? "text-wisen-texto-suave" : "text-slate-400"}`}
                  />
                </button>
              ))}
          </div>
        )}

        {visibleTags.length === 0 && (
          <p className="py-4 text-sm text-wisen-titulo">
            Nenhum tema encontrado. Tente outra busca.
          </p>
        )}

        {showSaveControls && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-wisen-borda/70 pt-4">
            {!canSave && (
              <p className="text-xs text-wisen-texto-suave">
                {`Selecione pelo menos ${minimumSelections} interesses (${interests.length}/${minimumSelections}).`}
              </p>
            )}
            <Button
              type="button"
              onClick={onSave}
              disabled={!hasChanges || saving || !canSave}
              className={`ml-auto ${profileSaveAction}`}
              data-wisen-hover="preserve"
            >
              {saving ? "Salvando..." : "Salvar interesses"}
            </Button>
          </div>
        )}
      </CardContent>
    </Container>
  );
}
