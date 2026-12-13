"use client";

import { CreditCard } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { subscriptionOngoing, subscriptionStatus, useBilling } from "@/lib/billing-client";
import { obterPlano } from "@/lib/planos";
import { requisitar } from "@/services/api";
import { ProfileSection, profileSaveAction } from "./profileSection";

const localDate = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" });

export function SubscriptionCard() {
  const { billing, setBilling, error: loadError, retry } = useBilling();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const subscription = billing?.subscription;
  const ongoing = subscriptionOngoing(subscription);

  async function cancel() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      setBilling(await requisitar("/billing/cancel", { method: "POST" }));
      setConfirm(false);
    } catch (failure) {
      setError(failure.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  if (billing && !billing.enabled) return null;
  if (!billing && !loadError) return null;

  const current = obterPlano(billing?.plan);
  const requested = obterPlano(subscription?.plan);
  const cancellable =
    ongoing &&
    subscription.method !== "pix" &&
    ["pending", "authorized", "paused"].includes(subscription.state);

  return (
    <ProfileSection
      icon={CreditCard}
      title="Assinatura"
      description="Consulte seu plano e gerencie a renovação."
    >
      {!billing ? (
        <div role="alert">
          <p className="text-sm">{loadError}</p>
          <Button variant="outline" className="mt-3" onClick={retry}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-start justify-between gap-4 text-wisen-titulo">
          <div className="space-y-1">
            <p className="font-semibold">{current.nome}</p>
            <p className="text-sm" role="status">
              {subscriptionStatus(billing)}
              {ongoing && current.id === "free" && requested ? ` · ${requested.nome}` : ""}
            </p>
            {billing.paidUntil && (
              <p className="text-sm">
                Período pago até {localDate.format(new Date(billing.paidUntil))}.
              </p>
            )}
          </div>
          {ongoing && subscription.method === "pix" && current.id === "free" && (
            <Link
              href="/pagamento"
              className={`${profileSaveAction} inline-flex items-center justify-center`}
            >
              Ver pagamento Pix
            </Link>
          )}
          {!ongoing && current.id === "free" && (
            <Link
              href="/pagamento"
              className={`${profileSaveAction} inline-flex items-center justify-center`}
            >
              Escolher plano
            </Link>
          )}
          {cancellable && !confirm && (
            <Button type="button" variant="outline" onClick={() => setConfirm(true)}>
              Cancelar renovação
            </Button>
          )}
          {confirm && (
            <div className="w-full space-y-3 border-t border-wisen-borda pt-3">
              <p className="text-sm">
                Confirma o cancelamento da renovação? Seu acesso segue disponível até o fim do
                período pago.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => setConfirm(false)}
                >
                  Voltar
                </Button>
                <Button type="button" disabled={busy} onClick={cancel}>
                  {busy ? "Cancelando…" : "Confirmar cancelamento"}
                </Button>
              </div>
            </div>
          )}
          {error && (
            <p role="alert" className="w-full text-sm text-red-700 dark:text-red-300">
              {error}
            </p>
          )}
        </div>
      )}
    </ProfileSection>
  );
}
