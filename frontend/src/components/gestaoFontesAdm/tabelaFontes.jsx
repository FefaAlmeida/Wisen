import { ArrowUpRight, Pause, Play } from "lucide-react";
import { AdminZuzuPortrait } from "@/components/admin/adminZuzuPortrait";
import { Button } from "@/components/ui/button";

function SourceStatus({ active }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
        active
          ? "bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300"
          : "bg-red-100 dark:bg-red-950/70 text-red-800 dark:text-red-300"
      }`}
    >
      {active ? "Ativa" : "Pausada"}
    </span>
  );
}
function SourceName({ source, onEdit }) {
  return (
    <div className="min-w-0">
      <button
        type="button"
        onClick={() => onEdit(source)}
        className="text-left text-sm font-medium text-wisen-titulo outline-none hover:underline focus-visible:underline"
      >
        {source.nome}
      </button>
      <p className="mt-1 max-w-sm break-all text-xs text-wisen-texto-suave">{source.url}</p>
    </div>
  );
}
function SourceActions({ source, onEdit, onToggle, busy, mobile = false }) {
  return (
    <div className="flex items-center justify-end gap-1">
      <Button
        variant={mobile ? "outline" : "ghost"}
        disabled={busy}
        onClick={() => onEdit(source)}
        aria-label={`Editar ${source.nome}`}
        className={
          mobile
            ? "h-10 grow border-wisen-borda text-xs text-wisen-texto-suave hover:bg-wisen-admin-control-hover active:bg-wisen-admin-control-hover"
            : "text-xs text-wisen-texto-suave hover:bg-transparent hover:text-wisen-destaque dark:hover:bg-transparent"
        }
      >
        Gerenciar
        <ArrowUpRight className="size-3.5" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        disabled={busy}
        onClick={() => onToggle(source)}
        aria-label={`${source.ativo ? "Pausar" : "Ativar"} ${source.nome}`}
        className={
          mobile
            ? "size-10 shrink-0 text-wisen-texto-suave hover:bg-transparent hover:text-wisen-destaque dark:hover:bg-transparent"
            : "size-8 text-wisen-texto-suave hover:bg-transparent hover:text-wisen-destaque dark:hover:bg-transparent"
        }
      >
        {source.ativo ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
      </Button>
    </div>
  );
}
export default function TabelaFontes({ fontes, aoEditar, aoAlternarStatus, busy }) {
  if (!fontes.length)
    return (
      <div className="px-5 py-14 text-center">
        <AdminZuzuPortrait className="mx-auto mb-3" />
        <h3 className="text-sm font-medium text-wisen-titulo">Nenhuma fonte encontrada</h3>
        <p className="mt-2 text-sm text-wisen-texto-suave">
          Tente outro nome, endereço ou combinação de filtros.
        </p>
      </div>
    );
  return (
    <div className="@container/sources min-w-0">
      <div className="hidden overflow-x-auto @min-[48rem]/sources:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Fontes RSS cadastradas e configurações de coleta</caption>
          <thead className="border-y border-wisen-borda bg-secondary">
            <tr className="text-[10px] font-semibold tracking-wider text-wisen-titulo uppercase">
              <th scope="col" className="px-5 py-3">
                Fonte
              </th>
              <th scope="col" className="px-4 py-3 text-center">
                Status
              </th>
              <th scope="col" className="px-4 py-3">
                Última coleta
              </th>
              <th scope="col" className="px-4 py-3">
                Frequência
              </th>
              <th scope="col" className="px-5 py-3 text-right">
                <span className="sr-only">Gerenciar fonte</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-wisen-borda">
            {fontes.map((source) => (
              <tr key={source.id} className="transition-colors hover:bg-wisen-admin-hover">
                <td className="px-5 py-4">
                  <SourceName source={source} onEdit={aoEditar} />
                </td>
                <td className="px-4 py-4 text-center whitespace-nowrap">
                  <SourceStatus active={source.ativo} />
                </td>
                <td className="px-4 py-4 text-xs tabular-nums text-wisen-texto-suave">
                  {source.ultimaColeta}
                </td>
                <td className="px-4 py-4 text-xs text-wisen-texto-suave">{source.frequencia}</td>
                <td className="px-5 py-4">
                  <SourceActions
                    source={source}
                    onEdit={aoEditar}
                    onToggle={aoAlternarStatus}
                    busy={busy}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="divide-y divide-wisen-borda border-t border-wisen-borda @min-[48rem]/sources:hidden">
        {fontes.map((source) => (
          <article key={source.id} className="min-w-0 space-y-4 p-4 sm:p-5">
            <SourceName source={source} onEdit={aoEditar} />
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
              <SourceStatus active={source.ativo} />
              <span className="text-wisen-texto-suave">{source.frequencia}</span>
              <span className="text-wisen-texto-suave">Última coleta: {source.ultimaColeta}</span>
            </div>
            <SourceActions
              source={source}
              onEdit={aoEditar}
              onToggle={aoAlternarStatus}
              busy={busy}
              mobile
            />
          </article>
        ))}
      </div>
    </div>
  );
}
