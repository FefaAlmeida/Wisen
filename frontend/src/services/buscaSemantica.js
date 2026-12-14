import { requisitar } from "./api";

export async function buscarPorSignificado(query, { limit, signal, timeout = 60000 } = {}) {
  const deadline = AbortSignal.timeout(timeout);
  const requestSignal = signal ? AbortSignal.any([signal, deadline]) : deadline;
  try {
    const { id } = await requisitar("/search", {
      method: "POST",
      body: { query, limit },
      signal: requestSignal,
    });
    for (;;) {
      const result = await requisitar(`/search/${encodeURIComponent(id)}`, {
        signal: requestSignal,
      });
      if (result.status === "completed") return result.results ?? [];
      if (result.status === "failed") throw new Error(result.error ?? "Busca indisponível");
      await new Promise((resolve, reject) => {
        function abort() {
          clearTimeout(timer);
          reject(requestSignal.reason);
        }
        const timer = setTimeout(() => {
          requestSignal.removeEventListener("abort", abort);
          resolve();
        }, 1500);
        if (requestSignal.aborted) abort();
        else requestSignal.addEventListener("abort", abort, { once: true });
      });
    }
  } catch (error) {
    if (deadline.aborted)
      throw new Error(
        "A busca está demorando mais que o esperado. Tente novamente em alguns instantes.",
      );
    throw error;
  }
}
