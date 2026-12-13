"use client";
import { Bookmark } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AdminSidebar } from "@/components/admin/adminSidebar";
import { AppTopBar } from "@/components/app/appTopBar";
import { Feedback } from "@/components/app/feedback";
import { PageHeader } from "@/components/app/pageHeader";
import { Footer } from "@/components/footer";
import { ConnectionsBackground } from "@/components/homeCliente/connectionsBackground";
import Sidebar from "@/components/sidebar";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { requisitar } from "@/services/api";

export { requisitar };

const generationError = (error) =>
  ({
    "Configure OPENAI_API_KEY para habilitar geração":
      "A geração de novos conteúdos está temporariamente indisponível. Você pode continuar estudando os conteúdos já publicados.",
    PROVIDER_AUTH: "A geração está indisponível. A administração precisa verificar a configuração.",
    PROVIDER_PERMISSION: "A geração está indisponível. A administração precisa verificar o acesso.",
    PROVIDER_MODEL: "O modelo está temporariamente indisponível.",
    PROVIDER_QUOTA: "A geração está indisponível por limite de crédito do provedor.",
    PROVIDER_RATE_LIMIT: "O serviço está ocupado. Tente novamente mais tarde.",
    PROVIDER_ERROR: "O serviço de geração está temporariamente indisponível.",
    PROVIDER_USAGE_UNKNOWN:
      "A geração foi interrompida e precisa de verificação antes de uma nova tentativa.",
    PROVIDER_REFUSAL: "Não foi possível gerar uma resposta para este conteúdo.",
    PROVIDER_INCOMPLETE: "A resposta ficou incompleta. Tente novamente mais tarde.",
    PROVIDER_INVALID_OUTPUT: "Não foi possível validar a resposta gerada.",
    AI_PROVIDER_CHANGED: "O modo de geração mudou. Solicite uma nova explicação.",
    BACKGROUND_DISABLED: "A geração automática está desativada.",
    BUDGET_EXHAUSTED:
      "O limite mensal de IA foi atingido. Conteúdos já disponíveis continuam acessíveis.",
    DAILY_LIMIT: "Você atingiu seu limite de gerações de hoje. Tente novamente amanhã.",
    EMAIL_UNVERIFIED: "Confirme seu e-mail para gerar explicações.",
  })[error] ?? error;
export const statusText = { gap: "Lacuna", review: "Em revisão", mastered: "Dominado" };
export function useResource(path, revision, { keepPreviousData = false } = {}) {
  const [state, setState] = useState({ data: null, error: "", loading: true });
  const [version, reload] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: version and revision trigger a refresh.
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    setState((previous) => ({
      data: keepPreviousData ? previous.data : null,
      error: "",
      loading: true,
    }));
    requisitar(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setState({ data, error: "", loading: false });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setState({ data: null, error: error.message, code: error.code, loading: false });
      });
    return () => controller.abort();
  }, [path, version, revision, keepPreviousData]);
  return { ...state, reload: () => reload((v) => v + 1) };
}
export function Frame({
  title,
  description,
  active = "Início",
  admin = false,
  showConnections = true,
  pageSearch,
  onPageSearchChange,
  children,
}) {
  return (
    <div
      data-wisen-area={admin ? "admin" : undefined}
      className="min-h-screen bg-wisen-superficie font-[family-name:var(--font-geist-sans)] text-wisen-titulo"
    >
      {admin ? <AdminSidebar activeItem={active} /> : <Sidebar activeItem={active} />}
      <main className="relative isolate min-h-screen min-w-0 pt-[76px] sm:ml-[76px] lg:ml-[240px]">
        {showConnections && <ConnectionsBackground fadeTop={false} />}
        <AppTopBar admin={admin} value={pageSearch} onQueryChange={onPageSearchChange} />
        <div className="wisen-container relative z-10 pt-7 pb-12">
          {title && <PageHeader title={title} description={description} className="mb-7" />}
          {children}
        </div>
        <Footer variant={admin ? "admin" : "cliente"} sidebarOffset={false} />
      </main>
    </div>
  );
}

export function State({ resource, children }) {
  if (resource.loading)
    return (
      <Feedback
        tone="loading"
        title="Carregando…"
        description="Estamos preparando suas informações."
      />
    );
  if (resource.code === "PLAN_REQUIRED") return <PlanRequired message={resource.error} />;
  if (resource.error)
    return (
      <Feedback
        tone="error"
        title="Não foi possível carregar"
        description={resource.error}
        onRetry={resource.reload}
      />
    );
  return children;
}

export function PlanRequired({ message }) {
  return (
    <div className="space-y-3" role="alert">
      <p>{message}</p>
      <Link
        href="/pagamento"
        className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
      >
        Ver planos
      </Link>
    </div>
  );
}
export function Panel({ title, children }) {
  return (
    <section className="wisen-panel mb-6 p-5 sm:p-6">
      {title && <h2 className="mb-4 text-xl font-semibold">{title}</h2>}
      {children}
    </section>
  );
}
export function EventList({ items = [] }) {
  const [hidden, setHidden] = useState([]);
  return items.length ? (
    <div className="divide-y divide-wisen-borda">
      {items
        .filter((item) => !hidden.includes(item.id))
        .map((item) => (
          <article key={item.id} className="py-5 first:pt-0">
            <p className="mb-2 text-xs text-wisen-texto-suave">
              {new Date(item.updated_at).toLocaleDateString("pt-BR")}
              {item.source_count ? ` · ${item.source_count} fonte(s)` : ""}
            </p>
            <p className="mb-2 flex flex-wrap gap-2 text-xs text-wisen-texto-suave">
              {item.recommendation_reason && <span>{item.recommendation_reason}</span>}
              {item.reading_status === "read" && <span>Lido</span>}
              {item.reading_status === "reading" && <span>Continuar lendo</span>}
              {item.updated && <span>Atualizada</span>}
            </p>
            <h2 className="text-xl font-semibold">
              <Link className="hover:underline" href={`/paginaEvento?id=${item.id}`}>
                {item.title}
              </Link>
            </h2>
            <p className="mt-2 max-w-prose text-sm leading-7 text-wisen-texto-suave">{item.summary}</p>
            <button
              type="button"
              className="mt-3 text-xs underline"
              onClick={async () => {
                try {
                  await requisitar("/feed/interactions", {
                    method: "POST",
                    body: { eventId: item.id, type: "dismiss", requestId: crypto.randomUUID() },
                  });
                  setHidden((v) => [...v, item.id]);
                } catch (e) {
                  toast.error(e.message);
                }
              }}
            >
              N?o tenho interesse
            </button>
          </article>
        ))}
    </div>
  ) : (
    <Feedback
      title="Ainda não há eventos disponíveis"
      description="Novos conteúdos aparecerão após o processamento das fontes."
    />
  );
}
export function SaveButton({ type, id, initialSavedId = null }) {
  const [busy, setBusy] = useState(false);
  const [savedId, setSavedId] = useState(initialSavedId);
  async function save() {
    setBusy(true);
    try {
      if (savedId) {
        await requisitar(`/saved/${savedId}`, { method: "DELETE" });
        setSavedId(null);
        toast.success("Removido dos salvos");
      } else {
        const saved = await requisitar("/saved", { method: "POST", body: { type, id } });
        setSavedId(saved.id);
        toast.success("Salvo na sua biblioteca");
      }
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Button
      type="button"
      variant="outline"
      data-wisen-hover="preserve"
      className="aria-pressed:bg-wisen-hover aria-pressed:text-wisen-titulo enabled:hover:border-wisen-link-hover enabled:hover:bg-transparent enabled:hover:text-wisen-link-hover focus-visible:border-wisen-link-hover focus-visible:text-wisen-link-hover"
      aria-pressed={!!savedId}
      disabled={busy}
      onClick={save}
    >
      <Bookmark size={16} aria-hidden="true" fill={savedId ? "currentColor" : "none"} />
      {savedId ? "Salvo" : "Salvar"}
    </Button>
  );
}
export function Familiarity() {
  const resource = useResource("/preferences/familiarity");
  const [busy, setBusy] = useState(false);
  async function select(value) {
    setBusy(true);
    try {
      await requisitar("/preferences/familiarity", {
        method: "PUT",
        body: { familiarity: value || null },
      });
      toast.success("Familiaridade salva.");
      resource.reload();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel title="Seu ponto de partida">
      <label htmlFor="familiaridade" className="mb-3 block text-sm text-wisen-texto-suave">
        Como você se sente ao ler sobre economia? Isso ajusta a linguagem, sem testar seu
        conhecimento.
      </label>
      <select
        id="familiaridade"
        disabled={busy || resource.loading}
        value={resource.data?.familiarity ?? ""}
        onChange={(e) => select(e.target.value)}
        className="max-w-full rounded-lg border bg-card p-3"
      >
        <option value="">Prefiro responder depois</option>
        <option value="beginner">Estou começando</option>
        <option value="basic">Entendo o básico</option>
        <option value="experienced">Já acompanho economia</option>
      </select>
      {resource.error && (
        <p role="alert" className="mt-3 text-sm">
          {resource.error}
        </p>
      )}
    </Panel>
  );
}
export function AccountNotice() {
  const resource = useResource("/account/status");
  if (resource.data?.aiProvider === "mock")
    return (
      <Panel title="Modo de demonstração">
        <p className="text-sm">
          Explore as telas com explicações simuladas, sem custo de IA. Os exemplos fictícios estão
          identificados como demonstração. A confirmação de e-mail não é necessária neste modo.
        </p>
      </Panel>
    );
  if (!resource.data || resource.data.user.email_verified_at) return null;
  return (
    <Panel title="Confirme seu e-mail">
      <p className="mb-4 text-sm">
        Você pode explorar o conteúdo. Para gerar explicações personalizadas, confirme seu e-mail.
      </p>
      <Button
        variant="outline"
        onClick={async () => {
          try {
            const result = await requisitar("/account/verification", { method: "POST" });
            toast.success(result.message);
          } catch (e) {
            toast.error(e.message);
          }
        }}
      >
        Reenviar confirmação
      </Button>
    </Panel>
  );
}
export function Generation({ target, operation = "explanation", passage, onCompleted }) {
  const [task, setTask] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!task || !["pending", "processing"].includes(task.status)) return;
    const controller = new AbortController();
    const timer = setTimeout(
      () =>
        requisitar(`/generations/${task.id}`, { signal: controller.signal })
          .then((data) => {
            setTask(data);
            if (data.status === "completed") onCompleted?.();
          })
          .catch((e) => {
            if (!controller.signal.aborted) setError(e);
          }),
      1500,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [task, onCompleted]);
  async function generate(op) {
    setBusy(true);
    setError(null);
    try {
      const result = await requisitar("/generations", {
        method: "POST",
        body: { ...target, operation: op, ...(passage ? { passage } : {}) },
      });
      setTask(result);
      if (result.status === "completed") onCompleted?.();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  const pending = task && ["pending", "processing"].includes(task.status);
  const preparing = operation === "questions" ? "Preparando questões…" : "Preparando explicação…";
  return (
    <div className="space-y-4">
      <Button disabled={busy || pending} onClick={() => generate(operation)}>
        {busy || pending
          ? preparing
          : operation === "questions"
            ? "Preparar questões de revisão"
            : operation === "passage"
              ? "Explicar trecho"
              : operation === "concept"
                ? "Explicar conceito"
                : "Explicar para mim"}
      </Button>
      {error?.code === "PLAN_REQUIRED" ? (
        <PlanRequired message={error.message} />
      ) : (
        error && <p role="alert">{error.message}</p>
      )}
      {task?.error && <p role="status">{generationError(task.error)}</p>}
      {task?.result?.text && (
        <div className="max-w-prose whitespace-pre-wrap text-base leading-8">
          <p>{task.result.text}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button variant="outline" disabled={busy || pending} onClick={() => generate("deepen")}>
              Aprofundar
            </Button>
            <GenerationFeedback taskId={task.id} />
          </div>
        </div>
      )}
    </div>
  );
}
function GenerationFeedback({ taskId }) {
  async function send(useful) {
    try {
      await requisitar(`/generations/${taskId}/feedback`, {
        method: "POST",
        body: { useful, clear: useful, unnecessary: !useful },
      });
      toast.success("Feedback registrado");
    } catch (e) {
      toast.error(e.message);
    }
  }
  return (
    <>
      <Button variant="outline" onClick={() => send(true)}>
        Ajudou a entender
      </Button>
      <Button variant="outline" onClick={() => send(false)}>
        Preciso de outra explicação
      </Button>
    </>
  );
}

export function Exposure({ concepts }) {
  const ids = concepts.map((c) => c.id).join(",");
  const sent = useRef(new Set());
  useEffect(() => {
    for (const conceptId of ids.split(",").filter(Boolean)) {
      if (sent.current.has(conceptId)) continue;
      sent.current.add(conceptId);
      requisitar("/interactions", {
        method: "POST",
        body: { conceptId, type: "exposure", requestId: crypto.randomUUID() },
      }).catch(() => sent.current.delete(conceptId));
    }
  }, [ids]);
  return null;
}
