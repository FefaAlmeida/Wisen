"use client";

import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import { AuthBrandBar } from "@/components/authBrandBar";
import { CheckoutCardPreview } from "@/components/checkoutCardPreview";
import { MercadoPagoCardForm } from "@/components/mercadoPagoCardForm";
import { SeletorPlanos } from "@/components/seletorPlanos";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { subscriptionOngoing, subscriptionStatus, useBilling } from "@/lib/billing-client";
import { obterPlano } from "@/lib/planos";
import { requisitar } from "@/services/api";
import styles from "./authForm.module.css";

export function CheckoutPlanos({ planoInicial, chooseFirst, exitHref, signup }) {
  const { billing, setBilling, error: loadError, retry } = useBilling();
  const [selected, setSelected] = useState(planoInicial);
  const [payment, setPayment] = useState(Boolean(planoInicial) && !chooseFirst);
  const [busy, setBusy] = useState(false);
  const [cardReady, setCardReady] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [error, setError] = useState("");
  const heading = useRef(null);
  const formId = useId();
  const priceId = `${formId}-price`;

  const ongoing = subscriptionOngoing(billing?.subscription);
  const committed = ongoing || (billing && billing.plan !== "free");
  const plano = obterPlano(billing?.plan !== "free" ? billing?.plan : billing?.subscription?.plan);
  const summary = committed ? plano : obterPlano(selected);
  const showPayment = payment || committed;
  const exitLabel = signup ? "Continuar para o Wisen" : "Voltar ao perfil";

  function switchStep(open) {
    const url = new URL(window.location.href);
    if (selected) url.searchParams.set("plan", selected);
    if (open) url.searchParams.delete("step");
    else url.searchParams.set("step", "plans");
    window.history.replaceState(null, "", url);
    setPayment(open);
    setFocusedField(null);
    setError("");
    requestAnimationFrame(() => heading.current?.focus());
  }

  async function subscribe(cardToken) {
    try {
      setBilling(
        await requisitar("/billing/subscribe", {
          method: "POST",
          body: { plan: selected, cardToken },
        }),
      );
    } catch (failure) {
      setError(failure.message);
      retry();
    }
  }

  function updateBusy(value) {
    if (value) setError("");
    setBusy(value);
  }

  return (
    <Card
      className={`${styles.glass} ${styles.flowStep} ${showPayment ? styles.checkoutStep : ""}`}
      data-auth-plans={!showPayment || undefined}
      data-auth-checkout={showPayment || undefined}
    >
      <AuthBrandBar closeHref={busy ? undefined : exitHref} />
      <CardHeader>
        <h1
          className={`${styles.headline} ${styles.stepHeadline} text-center`}
          ref={heading}
          tabIndex={-1}
        >
          {showPayment ? "Faça o pagamento" : "Escolha seu plano"}
        </h1>
      </CardHeader>
      <CardContent>
        {!billing &&
          (loadError ? (
            <div className="space-y-2">
              <p role="alert">{loadError}</p>
              <button type="button" onClick={retry} className={styles.backToPlans}>
                Tentar novamente
              </button>
            </div>
          ) : (
            <p role="status" className="text-sm">
              Carregando assinatura…
            </p>
          ))}

        {billing && !showPayment && (
          <SeletorPlanos
            planoSelecionado={selected}
            onSelect={setSelected}
            onBack={() => window.location.assign(exitHref)}
            onContinue={(plan) => {
              if (plan.id === "free") window.location.assign(exitHref);
              else switchStep(true);
            }}
          />
        )}
        {billing && showPayment && summary && (
          <>
            <div className={styles.checkoutGrid}>
              <section className={styles.orderSummary} aria-labelledby="order-title">
                {!committed && billing.enabled && (
                  <CheckoutCardPreview focusedField={focusedField} />
                )}
                <div className={styles.orderDescription}>
                  <div>
                    <h2 id="order-title" className={styles.orderName}>
                      Plano {summary.nome}
                    </h2>
                    <div id={priceId}>
                      <p className={styles.orderPrice}>
                        <strong>{summary.preco}</strong>
                        <span>por mês</span>
                      </p>
                      <span className="sr-only">Renovação automática.</span>
                    </div>
                  </div>
                  <span className={styles.orderSelected} aria-hidden="true">
                    <Check size={14} strokeWidth={2.75} />
                  </span>
                </div>
              </section>

              <section className={styles.paymentPanel} aria-labelledby="payment-title">
                <h2 id="payment-title" className={committed ? "text-lg font-semibold" : "sr-only"}>
                  {committed ? "Situação da assinatura" : "Cartão de crédito"}
                </h2>
                {committed ? (
                  <>
                    <p role="status" className="mt-4 text-base font-semibold">
                      {subscriptionStatus(billing)}
                    </p>
                    {billing.plan === "free" && (
                      <p className="mt-2 max-w-[42ch] text-sm leading-relaxed text-[#C2CCDA]">
                        Assim que o pagamento for aprovado, seu plano será liberado. Você pode
                        acompanhar a situação pelo perfil.
                      </p>
                    )}
                    <Link href={exitHref} className={`${styles.paymentAction} mt-6`}>
                      {exitLabel}
                      <ArrowRight aria-hidden="true" className="size-4" />
                    </Link>
                  </>
                ) : billing.enabled ? (
                  <MercadoPagoCardForm
                    id={formId}
                    publicKey={billing.publicKey}
                    busy={busy}
                    onBusyChange={updateBusy}
                    onReadyChange={setCardReady}
                    onFocusedFieldChange={setFocusedField}
                    onToken={subscribe}
                    submitError={error}
                  />
                ) : (
                  <p className="max-w-[42ch] text-sm leading-relaxed text-[#C2CCDA]">
                    O checkout está indisponível. Volte aos planos para continuar com Free.
                  </p>
                )}
              </section>
            </div>
            {!committed && (
              <footer className={styles.checkoutActions}>
                <button
                  type="button"
                  onClick={() => switchStep(false)}
                  disabled={busy}
                  className={styles.backToPlans}
                >
                  <ArrowLeft aria-hidden="true" className="size-4 shrink-0" />
                  Voltar
                </button>
                <button
                  type="submit"
                  form={formId}
                  disabled={!billing.enabled || !cardReady || busy}
                  aria-busy={busy}
                  aria-describedby={priceId}
                  className={`${styles.paymentAction} ${styles.checkoutContinue}`}
                >
                  {busy ? "Processando…" : "Continuar"}
                  <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
                </button>
              </footer>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
