"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { requisitar } from "@/services/api";

const running = (task) => ["pending", "processing"].includes(task?.status);
const errors = {
  NEWS_NO_SOURCES: "A busca não retornou fontes verificáveis para este acontecimento.",
  NEWS_PROVIDER_CHANGED: "O modo de IA mudou. Solicite uma nova busca de fontes.",
  PROVIDER_INVALID_OUTPUT: "A resposta precisa de novas fontes ou de outra tentativa.",
};

export default function EditorialNews({ eventId, onPublished, curationBusy }) {
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState([]);
  const [loadedSourceTask, setLoadedSourceTask] = useState(null);
  const endpoint = `/admin/editorial/${eventId}`;
  const pending = running(data?.sources) || running(data?.draft);

  // biome-ignore lint/correctness/useExhaustiveDependencies: revision refreshes the server state after an action.
  useEffect(() => {
    const controller = new AbortController();
    let timer;
    async function refresh() {
      try {
        const next = await requisitar(endpoint, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setData(next);
        if (running(next.sources) || running(next.draft)) timer = setTimeout(refresh, 1500);
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure.message);
      }
    }
    refresh();
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [endpoint, revision]);

  async function submit(body) {
    setBusy(true);
    setError("");
    try {
      const result = await requisitar(endpoint, { method: "POST", body });
      setData((previous) => {
        if (body.action === "discover")
          return { ...previous, sources: { id: result.taskId, status: "pending" } };
        if (body.action === "draft")
          return { ...previous, draft: { id: result.taskId, status: "pending" } };
        return { ...previous, published: true, sources: null, draft: null };
      });
      if (body.action === "publish") onPublished(result.event);
      setRevision((current) => current + 1);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  const sources = data?.sources?.result?.sources ?? [];
  const draft = data?.draft?.result;
  const sourceId = data?.sources?.id;
  const checked = loadedSourceTask === sourceId ? selected : [];
  const canPublish = draft && !pending && !busy && !curationBusy;
  const taskError = data?.draft?.error || data?.sources?.error;

  return (
    <section className="wisen-panel space-y-4 p-4 sm:p-5" aria-labelledby="editorial-title">
      <h2 id="editorial-title" className="font-semibold">
        Publicação da matéria
      </h2>
      {!data?.published && (
        <p className="text-sm text-wisen-texto-suave">
          Publicar a matéria também conclui a revisão do agrupamento.
        </p>
      )}
      {data?.mock && (
        <p className="text-sm text-wisen-texto-suave">
          Modo simulado. Usa os artigos já vinculados ao evento.
        </p>
      )}
      {data?.published && (
        <p role="status" className="text-sm">
          Matéria publicada.
        </p>
      )}
      {(error || taskError) && (
        <p role="alert" className="text-sm">
          {error || errors[taskError] || taskError}
        </p>
      )}
      {pending && (
        <p role="status" className="text-sm">
          Processando…
        </p>
      )}
      <Button
        type="button"
        variant="outline"
        disabled={busy || curationBusy || pending || !data}
        onClick={() => submit({ action: "discover" })}
      >
        {sources.length ? "Consultar fontes novamente" : "Buscar fontes sobre o evento"}
      </Button>
      {!data && error && (
        <Button
          type="button"
          variant="outline"
          onClick={() => setRevision((current) => current + 1)}
        >
          Tentar novamente
        </Button>
      )}
      {sources.length > 0 && (
        <fieldset disabled={busy || curationBusy || pending} className="space-y-3">
          <legend className="mb-2 text-sm font-semibold">Selecione as fontes aprovadas</legend>
          {sources.map((source) => (
            <div key={source.url} className="rounded-lg border border-wisen-borda p-3 text-sm">
              <label className="flex items-start gap-2 font-medium">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={checked.includes(source.url)}
                  onChange={(event) => {
                    setLoadedSourceTask(sourceId);
                    setSelected(
                      event.target.checked
                        ? [...checked, source.url]
                        : checked.filter((value) => value !== source.url),
                    );
                  }}
                />
                {source.publisher}
              </label>
              <a href={source.url} target="_blank" rel="noreferrer" className="underline">
                {source.title}
              </a>
              <p className="mt-1 whitespace-pre-line text-wisen-texto-forte">{source.evidence}</p>
            </div>
          ))}
          <Button
            type="button"
            disabled={!checked.length}
            onClick={() => submit({ action: "draft", taskId: sourceId, urls: checked })}
          >
            Aprovar fontes e gerar rascunho
          </Button>
        </fieldset>
      )}
      {draft && (
        <div className="space-y-3 border-t border-wisen-borda pt-4">
          <h3 className="font-semibold">Rascunho para revisão</h3>
          <p className="text-lg font-semibold">{draft.title}</p>
          {draft.paragraphs.map((paragraph, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: draft paragraphs are read-only and stay in their published order.
            <p key={`${index}-${paragraph.text}`} className="whitespace-pre-line text-sm">
              {paragraph.text}{" "}
              {[...new Set(paragraph.references)].map((reference) => {
                const source = data.draft.selected_sources[reference - 1];
                return (
                  <a
                    key={reference}
                    href={source.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mr-1 underline"
                  >
                    {source.publisher}
                  </a>
                );
              })}
            </p>
          ))}
          <Button
            type="button"
            disabled={!canPublish}
            onClick={() => submit({ action: "publish", taskId: data.draft.id })}
          >
            Publicar matéria
          </Button>
        </div>
      )}
    </section>
  );
}
