"use client";

import { ListFilter } from "lucide-react";
import {
  SegmentedButton,
  segmentCountStyle,
  segmentListStyle,
} from "@/components/ui/segmented-control";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { coresStatusConceito } from "@/lib/coresStatusConceito";

const filtros = [
  { id: "todos", rotulo: "Todas", countKey: "total" },
  { id: "lacunas", rotulo: "Minhas lacunas", countKey: "gap", status: "Lacuna" },
  { id: "revisao", rotulo: "Em revisão", countKey: "review", status: "Em revisão" },
  { id: "dominados", rotulo: "Dominados", countKey: "mastered", status: "Dominado" },
];
const opcoesOrdenacao = [
  { value: "personalized", label: "Mais relevantes" },
  { value: "recent", label: "Mais recentes" },
  { value: "alphabetical", label: "Ordem alfabética" },
];
const itemOrdenacaoClassName =
  "data-[highlighted]:bg-wisen-destaque-suave dark:data-[highlighted]:bg-accent data-[highlighted]:text-wisen-titulo focus:bg-wisen-destaque-suave dark:focus:bg-accent focus:text-wisen-titulo";

export function FiltrosBiblioteca({
  filtroAtivo,
  onFiltroChange,
  counts,
  order,
  onOrderChange,
  search,
}) {
  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-3">
      {/* Filtros */}
      <fieldset className={segmentListStyle}>
        <legend className="sr-only">Filtrar conceitos</legend>
        {filtros.map((filtro) => {
          const quantidade = counts?.[filtro.countKey];
          const ativo = filtro.id === filtroAtivo;

          return (
            <SegmentedButton
              key={filtro.id}
              aria-pressed={ativo}
              onClick={() => onFiltroChange(filtro.id)}
            >
              {filtro.status && (
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: coresStatusConceito[filtro.status].indicador }}
                  aria-hidden="true"
                />
              )}
              {filtro.rotulo}
              {quantidade !== undefined && <span className={segmentCountStyle}>{quantidade}</span>}
            </SegmentedButton>
          );
        })}
      </fieldset>

      <div className="flex w-full flex-wrap items-center gap-2 min-[420px]:flex-nowrap sm:w-auto sm:flex-1 sm:min-w-90 sm:justify-end">
        <div className="flex min-w-40 flex-1 sm:max-w-64">{search}</div>
        <Select items={opcoesOrdenacao} value={order} onValueChange={onOrderChange}>
          <SelectTrigger
            aria-label="Ordenar conceitos"
            className="w-40 shrink-0 cursor-pointer border-wisen-borda text-xs font-medium text-wisen-texto-forte hover:bg-wisen-superficie focus-visible:border-wisen-destaque focus-visible:ring-wisen-destaque/25"
          >
            <ListFilter aria-hidden="true" className="size-3.5 text-wisen-texto-suave" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end" alignItemWithTrigger={false}>
            {opcoesOrdenacao.map(({ value, label }) => (
              <SelectItem key={value} className={itemOrdenacaoClassName} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
