"use client";

import { useEffect, useState } from "react";
import { requisitar } from "@/services/api";

export function subscriptionOngoing(subscription) {
  return Boolean(subscription && !["cancelled", "failed", "paid"].includes(subscription.state));
}

export function subscriptionStatus({ plan, subscription }) {
  if (subscription?.method === "pix") {
    if (plan !== "free") return "Acesso ativo · Pix avulso";
    if (subscription.state === "paid") return "Período pago encerrado";
    if (subscription.state === "failed") return "Pix encerrado";
    return "Aguardando pagamento via Pix";
  }
  switch (subscription?.state) {
    case "cancelled":
      return "Renovação cancelada";
    case "cancelling":
      return "Confirmando cancelamento";
    case "failed":
      return "Pagamento recusado";
    case "paused":
      return "Renovação pausada";
    default:
      if (plan !== "free") return "Assinatura ativa";
      return subscription ? "Aguardando confirmação do pagamento" : "Plano gratuito";
  }
}

export function useBilling() {
  const [billing, setBilling] = useState(null);
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  const pending =
    subscriptionOngoing(billing?.subscription) &&
    (billing?.plan === "free" || billing?.subscription?.state === "cancelling");

  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt refaz a consulta sob demanda.
  useEffect(() => {
    const controller = new AbortController();
    let timer;

    async function refresh() {
      try {
        const data = await requisitar("/billing", { signal: controller.signal });
        if (controller.signal.aborted) return;
        setBilling(data);
        setError("");
      } catch (failure) {
        if (!controller.signal.aborted && !pending) setError(failure.message);
      } finally {
        if (pending && !controller.signal.aborted) timer = setTimeout(refresh, 5000);
      }
    }

    void refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [attempt, pending]);

  return { billing, setBilling, error, retry: () => retry((value) => value + 1) };
}
