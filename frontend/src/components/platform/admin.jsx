"use client";
import { Search } from "lucide-react";
import { Fragment, useState } from "react";
import { AdminSummary } from "@/components/admin/adminSummary";
import {
  AdminTable,
  AdminTableCell,
  AdminTablePanel,
  AdminTableRow,
  adminTableAction,
} from "@/components/admin/adminTable";
import { adminFilterControl } from "@/components/admin/adminTableFilter";
import { BannerInicioAdm } from "@/components/inicioAdm/bannerInicioAdm";
import { CartoesMetricasAdm } from "@/components/inicioAdm/cartoesMetricasAdm";
import { GraficosAtividadeAdm } from "@/components/inicioAdm/graficosAtividadeAdm";
import { TabelasDesempenhoAdm } from "@/components/inicioAdm/tabelasDesempenhoAdm";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SegmentedButton, segmentListStyle } from "@/components/ui/segmented-control";
import { Frame, Panel, requisitar, State, useResource } from "./shared";

const catalogSections = {
  articles: "Artigos",
  events: "Eventos",
  concepts: "Conceitos",
  entities: "Entidades",
  audit: "Histórico de alterações",
};

const monitorSections = { charges: "Consumo de IA", tasks: "Processamento" };
const reais = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function AdminOverview() {
  const dashboard = useResource("/admin/dashboard");
  const overview = useResource("/admin/overview");
  return (
    <Frame admin active="Visão geral">
      <BannerInicioAdm />
      <div className="mt-7">
        <Panel title="Integrações">
          <State resource={overview}>
            {overview.data && (
              <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                <p>
                  Geração de IA:{" "}
                  {overview.data.integrations.ai ? "configurada" : "aguardando configuração"}.
                </p>
                <p>
                  E-mails:{" "}
                  {overview.data.integrations.email ? "configurados" : "aguardando configuração"}.
                </p>
              </div>
            )}
          </State>
        </Panel>
      </div>
      <div className="space-y-7">
        <State resource={dashboard}>
          {dashboard.data && (
            <>
              <CartoesMetricasAdm dados={dashboard.data.metrics} />
              <GraficosAtividadeAdm dados={dashboard.data} />
              <TabelasDesempenhoAdm dados={dashboard.data} />
            </>
          )}
        </State>
      </div>
    </Frame>
  );
}

export default function AdminMonitor() {
  const overview = useResource("/admin/overview");
  const integrations = overview.data?.integrations;
  const budget = overview.data?.budget;
  return (
    <Frame
      admin
      active="Monitor de IA"
      title={
        <>
          Monitor de <span className="text-wisen-destaque">IA.</span>
        </>
      }
    >
      <div className="mb-7">
        <AdminSummary
          title="Consumo e orçamento de IA"
          description="Acompanhe o orçamento mensal e compare os valores reservados com os custos estimados de cada chamada. Em Processamento, consulte as tarefas e tente novamente as que falharam ou foram pausadas."
        />
      </div>
      <State resource={overview}>
        {integrations && budget && (
          <div className="mb-6 grid gap-4 lg:grid-cols-2">
            <section className="wisen-panel space-y-2 p-4 text-sm text-wisen-texto-suave sm:p-5">
              <h2 className="text-sm font-semibold text-wisen-titulo">Validação da geração</h2>
              <p>
                {integrations.aiLastSuccess
                  ? `Última geração confirmada: ${new Date(integrations.aiLastSuccess).toLocaleString("pt-BR")}`
                  : "Nenhuma geração real confirmada."}
              </p>
              <p>
                {integrations.aiLastFailure
                  ? `Última falha: ${integrations.aiLastFailure.error}`
                  : "Nenhuma falha registrada."}
              </p>
            </section>
            <section className="wisen-panel space-y-2 p-4 text-sm text-wisen-texto-suave sm:p-5">
              <h2 className="text-sm font-semibold text-wisen-titulo">Orçamento mensal</h2>
              <p className="text-lg font-semibold tabular-nums text-wisen-titulo">
                {reais.format(budget.committed)} comprometidos de {reais.format(budget.limit)}
              </p>
              <p className="mt-2 text-sm">
                Saldo estimado: {reais.format(budget.remaining)}. Reservas de chamadas pendentes
                estão incluídas.
              </p>
              {budget.alerts.length > 0 && (
                <p role="status" className="mt-3">
                  Atenção: consumo atingiu {Math.max(...budget.alerts)}% do teto.
                </p>
              )}
            </section>
          </div>
        )}
      </State>
      <AdminSections sections={monitorSections} initial="charges" onChange={overview.reload} />
    </Frame>
  );
}

export function AdminCatalog() {
  return (
    <Frame
      admin
      active="Catálogo e histórico"
      title={
        <>
          Catálogo e <span className="text-wisen-destaque">histórico</span>
        </>
      }
    >
      <AdminSections sections={catalogSections} initial="articles" />
    </Frame>
  );
}

function AdminSections({ sections, initial, onChange }) {
  const [section, setSection] = useState(initial);
  return (
    <>
      <nav aria-label="Seções desta página" className={`${segmentListStyle} mb-5`}>
        {Object.entries(sections).map(([key, label]) => (
          <SegmentedButton key={key} aria-pressed={section === key} onClick={() => setSection(key)}>
            {label}
          </SegmentedButton>
        ))}
      </nav>
      <AdminRecords key={section} section={section} title={sections[section]} onChange={onChange} />
    </>
  );
}

function ArticlePreview({ article }) {
  const resource = useResource(`/admin/articles/${article.id}`);
  return (
    <DialogBody>
      <State resource={resource}>
        {resource.data && (
          <>
            <p className="mb-4 text-wisen-texto-suave">{resource.data.source}</p>
            <a href={resource.data.url} target="_blank" rel="noreferrer" className="underline">
              Ver publicação original
            </a>
            <p className="mt-4 whitespace-pre-wrap wrap-anywhere leading-relaxed">
              {resource.data.content || "O texto ainda não foi extraído."}
            </p>
          </>
        )}
      </State>
    </DialogBody>
  );
}

const recordColumns = {
  articles: ["Artigo", "Status", "Ações"],
  events: ["Evento", "Status", "Ações"],
  concepts: ["Conceito", "Ações"],
  entities: ["Entidade", "Tipo"],
  audit: ["Ação registrada", "Data e hora"],
  charges: ["Modelo", "Status", "Valor reservado", "Custo estimado", "Ações"],
  tasks: ["Operação", "Status", "Data e hora", "Ações"],
};

const recordStatuses = {
  active: "Ativo",
  archived: "Arquivado",
  merged: "Unificado",
  pending: "Pendente",
  processing: "Em processamento",
  processed: "Processado",
  pending_enrichment: "Aguardando enriquecimento",
  completed: "Concluído",
  failed: "Falhou",
  paused: "Pausado",
  reserved: "Reservado",
  unknown: "Consumo desconhecido",
  released: "Liberado",
};

const chargeAmount = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
});

function RecordStatus({ status }) {
  if (!status) return <span className="text-wisen-texto-suave">—</span>;
  return (
    <Badge variant={status === "failed" ? "destructive" : "outline"} className="text-xs">
      {recordStatuses[status] ?? status}
    </Badge>
  );
}

function recordName(item) {
  return item.title ?? item.name ?? item.operation ?? item.action ?? item.model ?? item.id;
}

function AdminRecords({ section, title, onChange }) {
  const resource = useResource(`/admin/${section}`);
  const [editing, setEditing] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [eventSearch, setEventSearch] = useState("");
  const isCuration = section === "events";
  const eventQuery = eventSearch
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
  const items = resource.data?.items ?? [];
  const visibleItems = isCuration
    ? items.filter((item) =>
        `${item.title ?? ""} ${item.summary ?? item.description ?? ""} ${item.category ?? ""}`
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLocaleLowerCase("pt-BR")
          .includes(eventQuery),
      )
    : items;
  async function act(body) {
    setBusy(true);
    setMessage("");
    try {
      await requisitar("/admin/actions", { method: "POST", body });
      setMessage("Alteração salva");
      setEditing(null);
      resource.reload();
      onChange?.();
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }
  const columns = recordColumns[section];
  const hasActions = columns.at(-1) === "Ações";
  const showStatus = columns[1] === "Status";
  const showDate = section === "tasks" || section === "audit";
  const panelTitle = isCuration ? "Eventos recentes" : title;

  return (
    <>
      <p role="status" className="text-sm text-wisen-texto-suave not-empty:mb-4">
        {message}
      </p>
      <AdminTablePanel
        title={panelTitle}
        toolbar={
          isCuration && (
            <div className="relative w-full min-w-0 sm:max-w-[360px]">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-wisen-texto-suave"
              />
              <Input
                aria-label="Buscar eventos"
                value={eventSearch}
                onChange={(event) => setEventSearch(event.target.value)}
                placeholder="Buscar eventos..."
                className={`${adminFilterControl} pl-9`}
              />
            </div>
          )
        }
      >
        <State resource={resource}>
          {visibleItems.length ? (
            <AdminTable title={panelTitle} columns={columns}>
              {visibleItems.map((item) => (
                <Fragment key={item.id}>
                  <AdminTableRow>
                    <AdminTableCell className="font-medium text-wisen-titulo">
                      {recordName(item)}
                      {item.error && (
                        <p className="mt-1 text-xs font-normal text-wisen-texto-suave">
                          {item.error}
                        </p>
                      )}
                    </AdminTableCell>
                    {showStatus && (
                      <AdminTableCell label="Status">
                        <RecordStatus
                          status={item.status ?? item.processing_status ?? item.lifecycle_status}
                        />
                      </AdminTableCell>
                    )}
                    {section === "entities" && (
                      <AdminTableCell label="Tipo" className="text-xs text-wisen-texto-suave">
                        {item.type ?? "—"}
                      </AdminTableCell>
                    )}
                    {showDate && (
                      <AdminTableCell
                        label="Data e hora"
                        className="text-xs tabular-nums text-wisen-texto-suave"
                      >
                        {item.created_at ? new Date(item.created_at).toLocaleString("pt-BR") : "—"}
                      </AdminTableCell>
                    )}
                    {section === "charges" && (
                      <>
                        <AdminTableCell label="Valor reservado" className="text-xs tabular-nums">
                          {chargeAmount.format(Number(item.reserved_brl))}
                        </AdminTableCell>
                        <AdminTableCell label="Custo estimado" className="text-xs tabular-nums">
                          {item.actual_brl == null
                            ? "A reconciliar"
                            : chargeAmount.format(Number(item.actual_brl))}
                        </AdminTableCell>
                      </>
                    )}
                    {hasActions && (
                      <AdminTableCell>
                        <div className="flex flex-wrap gap-2">
                          {section === "articles" && (
                            <>
                              <Dialog>
                                <DialogTrigger
                                  render={
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className={adminTableAction}
                                    >
                                      Abrir artigo
                                    </Button>
                                  }
                                />
                                <DialogContent size="lg" data-wisen-area="admin">
                                  <DialogHeader>
                                    <DialogTitle>{item.title}</DialogTitle>
                                  </DialogHeader>
                                  <ArticlePreview article={item} />
                                </DialogContent>
                              </Dialog>
                              <Button
                                disabled={busy}
                                variant="outline"
                                size="sm"
                                className={adminTableAction}
                                onClick={() =>
                                  act({ action: "article", id: item.id, visible: !item.visible })
                                }
                              >
                                {item.visible ? "Retirar do feed" : "Republicar"}
                              </Button>
                              <Button
                                disabled={busy}
                                variant="outline"
                                size="sm"
                                className={adminTableAction}
                                onClick={() => act({ action: "reprocess", id: item.id })}
                              >
                                Reprocessar
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className={adminTableAction}
                                onClick={() => setEditing({ ...item, mode: "move" })}
                              >
                                Mover ou separar
                              </Button>
                            </>
                          )}
                          {(section === "concepts" || section === "events") && (
                            <Button
                              variant="outline"
                              size="sm"
                              className={adminTableAction}
                              onClick={() => setEditing(item)}
                            >
                              Editar
                            </Button>
                          )}
                          {section === "events" && (
                            <Button
                              variant="outline"
                              size="sm"
                              className={adminTableAction}
                              onClick={() => setEditing({ ...item, mode: "merge" })}
                            >
                              Unir a outro evento
                            </Button>
                          )}
                          {section === "concepts" && (
                            <Button
                              variant="outline"
                              size="sm"
                              className={adminTableAction}
                              onClick={() => setEditing({ ...item, mode: "relation" })}
                            >
                              Editar relação
                            </Button>
                          )}
                          {section === "charges" &&
                            ["reserved", "unknown"].includes(item.status) && (
                              <Button
                                variant="outline"
                                size="sm"
                                className={adminTableAction}
                                onClick={() => setEditing({ ...item, mode: "reconcile" })}
                              >
                                Reconciliar consumo
                              </Button>
                            )}
                          {section === "tasks" && ["failed", "paused"].includes(item.status) && (
                            <Button
                              disabled={busy}
                              variant="outline"
                              size="sm"
                              className={adminTableAction}
                              onClick={() => act({ action: "retry", id: item.id })}
                            >
                              Tentar novamente
                            </Button>
                          )}
                        </div>
                      </AdminTableCell>
                    )}
                  </AdminTableRow>
                  {editing?.id === item.id && (
                    <AdminTableRow>
                      <AdminTableCell colSpan={columns.length}>
                        <Editor
                          key={`${editing.id}-${editing.mode ?? ""}`}
                          item={editing}
                          section={section}
                          onSave={act}
                          busy={busy}
                        />
                      </AdminTableCell>
                    </AdminTableRow>
                  )}
                </Fragment>
              ))}
            </AdminTable>
          ) : (
            <div className="border-t border-wisen-borda px-5 py-14 text-center">
              <p className="text-sm font-medium text-wisen-titulo">
                {isCuration && items.length > 0
                  ? "Nenhum evento corresponde à busca."
                  : isCuration
                    ? "Ainda não há eventos para revisar."
                    : "Nenhum registro nesta área."}
              </p>
            </div>
          )}
        </State>
      </AdminTablePanel>
    </>
  );
}
function Editor({ item, section, onSave, busy }) {
  const [name, setName] = useState(item.name ?? item.title ?? "");
  const [description, setDescription] = useState(item.description ?? item.summary ?? "");
  const [aliases, setAliases] = useState((item.aliases ?? []).join(", "));
  const targets = useResource(item.mode === "relation" ? "/admin/concepts" : "/admin/events");
  const [target, setTarget] = useState("");
  const [relation, setRelation] = useState("RELATED_TO");
  const [remove, setRemove] = useState(false);
  const [inputTokens, setInputTokens] = useState(0);
  const [outputTokens, setOutputTokens] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  function submit(e) {
    e.preventDefault();
    let body;
    if (item.mode === "reconcile")
      body = {
        action: "reconcile",
        id: item.id,
        inputTokens: Number(inputTokens),
        outputTokens: Number(outputTokens),
        confirmed,
      };
    else if (item.mode === "move") body = { action: "move", id: item.id, targetId: target || null };
    else if (item.mode === "merge") body = { action: "merge", id: item.id, targetId: target };
    else if (item.mode === "relation")
      body = { action: "relation", id: item.id, targetId: target, relation, remove };
    else if (section === "concepts")
      body = {
        action: "concept",
        id: item.id,
        name,
        description,
        aliases: aliases
          .split(",")
          .map((a) => a.trim())
          .filter(Boolean),
      };
    else body = { action: "event", id: item.id, title: name, summary: description };
    onSave(body);
  }
  return (
    <form
      className="space-y-4 rounded-xl border border-wisen-borda bg-wisen-superficie p-4"
      onSubmit={submit}
    >
      {item.mode === "reconcile" ? (
        <>
          <p className="text-sm">
            Consulte a chamada no provedor antes de liberar qualquer reserva. Informe o total
            faturado, incluindo raciocínio. Use zero somente quando confirmar que não houve consumo.
          </p>
          <label className="block">
            Tokens de entrada
            <input
              type="number"
              min={0}
              required
              value={inputTokens}
              onChange={(e) => setInputTokens(e.target.value)}
              className="wisen-control mt-2 block w-full max-w-xs px-3"
            />
          </label>
          <label className="block">
            Tokens de saída
            <input
              type="number"
              min={0}
              required
              value={outputTokens}
              onChange={(e) => setOutputTokens(e.target.value)}
              className="wisen-control mt-2 block w-full max-w-xs px-3"
            />
          </label>
          <label className="flex gap-2">
            <input
              required
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            Confirmei o consumo no provedor
          </label>
        </>
      ) : item.mode ? (
        <>
          <label className="block text-sm">
            {item.mode === "relation" ? "Conceito de destino" : "Evento de destino"}
            <select
              value={target}
              required={item.mode !== "move"}
              onChange={(e) => setTarget(e.target.value)}
              className="mt-2 w-full rounded-xl border border-wisen-borda bg-card p-3"
            >
              <option value="">{item.mode === "move" ? "Criar novo evento" : "Selecione"}</option>
              {targets.data?.items
                .filter((t) => t.id !== item.id && t.lifecycle_status !== "merged")
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title ?? t.name}
                  </option>
                ))}
            </select>
          </label>
          {item.mode === "move" && (
            <p className="text-sm">Deixe vazio para separar o artigo em um novo evento.</p>
          )}
          {item.mode === "relation" && (
            <>
              <select
                aria-label="Tipo de relação"
                value={relation}
                onChange={(e) => setRelation(e.target.value)}
                className="rounded-xl border border-wisen-borda bg-card p-3"
              >
                <option value="RELATED_TO">Relacionado</option>
                <option value="REQUIRES">Pré-requisito</option>
                <option value="PART_OF">Faz parte</option>
              </select>
              <label className="flex gap-2">
                <input
                  type="checkbox"
                  checked={remove}
                  onChange={(e) => setRemove(e.target.checked)}
                />
                Remover relação
              </label>
            </>
          )}
        </>
      ) : (
        <>
          <label className="block">
            {section === "concepts" ? "Nome" : "Título"}
            <input
              required
              value={name}
              maxLength={section === "concepts" ? 150 : 300}
              onChange={(e) => setName(e.target.value)}
              className="mt-2 w-full rounded-xl border border-wisen-borda bg-card p-3"
            />
          </label>
          <label className="block">
            {section === "concepts" ? "Definição" : "Resumo"}
            <textarea
              required
              maxLength={section === "concepts" ? 5000 : 10000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-2 min-h-28 w-full rounded-xl border border-wisen-borda bg-card p-3"
            />
          </label>
          {section === "concepts" && (
            <label className="block">
              Aliases, separados por vírgula
              <input
                value={aliases}
                onChange={(e) => setAliases(e.target.value)}
                className="mt-2 w-full rounded-xl border border-wisen-borda bg-card p-3"
              />
            </label>
          )}
        </>
      )}
      <Button disabled={busy} type="submit">
        {busy ? "Salvando…" : "Salvar alteração"}
      </Button>
    </form>
  );
}
