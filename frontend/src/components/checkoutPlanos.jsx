"use client";

import { ArrowLeft, ArrowRight, Check, CreditCard, QrCode } from "lucide-react";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import { AuthBrandBar } from "@/components/authBrandBar";
import { CheckoutCardPreview } from "@/components/checkoutCardPreview";
import { CheckoutPixCode, CheckoutPixForm } from "@/components/checkoutPix";
import { MercadoPagoCardForm } from "@/components/mercadoPagoCardForm";
import { ProOfferCountdown } from "@/components/proOfferCountdown";
import { SeletorPlanos } from "@/components/seletorPlanos";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { subscriptionOngoing, subscriptionStatus, useBilling } from "@/lib/billing-client";
import { formatarPreco, obterPlano } from "@/lib/planos";
import { useProOffer } from "@/lib/pro-offer";
import { requisitar } from "@/services/api";
import styles from "./authForm.module.css";

export function CheckoutPlanos({ planoInicial, chooseFirst, exitHref, signup }) {
  const { billing, setBilling, error: loadError, retry } = useBilling();
  const [selected, setSelected] = useState(planoInicial);
  const [payment, setPayment] = useState(Boolean(planoInicial) && !chooseFirst);
  const [methodChoice, setMethodChoice] = useState(null);
  const [method, setMethod] = useState(null);
  const [busy, setBusy] = useState(false);
  const [cardReady, setCardReady] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [error, setError] = useState("");
  const heading = useRef(null);
  const formId = useId();
  const priceId = `${formId}-price`;

  const offer = useProOffer(billing?.offer ?? null);
  const ongoing = subscriptionOngoing(billing?.subscription);
  const committed = ongoing || (billing && billing.plan !== "free");
  const plano = obterPlano(billing?.plan !== "free" ? billing?.plan : billing?.subscription?.plan);
  const summary = committed ? plano : obterPlano(selected);
  const showPayment = payment || committed;
  const payingWithPix = committed ? billing?.subscription?.method === "pix" : method === "pix";
  const choosePayment = !committed && !method && billing?.enabled;
  const pixCode = payingWithPix ? billing?.subscription?.pix : null;
  const intro = !committed && summary?.id === "pro" ? offer : null;
  const introPrice = committed ? billing?.subscription?.introAmountCents : intro?.amountCents;
  const showIntro = introPrice && (!committed || billing.plan === "free" || payingWithPix);
  const exitLabel = signup ? "Continuar para o Wisen" : "Voltar ao perfil";

  function switchStep(open) {
    const url = new URL(window.location.href);
    if (selected) url.searchParams.set("plan", selected);
    if (open) url.searchParams.delete("step");
    else url.searchParams.set("step", "plans");
    window.history.replaceState(null, "", url);
    setPayment(open);
    setMethod(null);
    setFocusedField(null);
    setError("");
    requestAnimationFrame(() => heading.current?.focus());
  }

  function chooseMethod(next) {
    setMethod(next);
    setCardReady(false);
    setFocusedField(null);
    setError("");
    requestAnimationFrame(() => heading.current?.focus());
  }

  async function submitPayment(details) {
    try {
      setBilling(
        await requisitar(method === "pix" ? "/billing/pix" : "/billing/subscribe", {
          method: "POST",
          body: { plan: selected, ...details, ...(intro && { offerEndsAt: intro.endsAt }) },
        }),
      );
    } catch (failure) {
      setError(failure.message);
      retry();
    }
  }

  async function createPix(cpf) {
    updateBusy(true);
    try {
      await submitPayment({ cpf });
    } finally {
      updateBusy(false);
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
          {!showPayment
            ? "Escolha seu plano"
            : !committed && !method && billing?.enabled
              ? "Como você quer pagar?"
              : "Faça o pagamento"}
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
            ofertaPro={billing.offer ?? null}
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
            <div
              className={`${styles.checkoutGrid} ${choosePayment || pixCode ? styles.checkoutWide : ""}`}
            >
              <section className={styles.orderSummary} aria-labelledby="order-title">
                {!committed && billing.enabled && method === "card" && (
                  <CheckoutCardPreview focusedField={focusedField} />
                )}
                <div className={styles.orderDescription}>
                  <div>
                    <h2 id="order-title" className={styles.orderName}>
                      Plano {summary.nome}
                    </h2>
                    <div id={priceId}>
                      <p className={styles.orderPrice}>
                        <strong>{showIntro ? formatarPreco(introPrice) : summary.preco}</strong>
                        <span>
                          {showIntro ? "no primeiro mês" : payingWithPix ? "por 1 mês" : "por mês"}
                        </span>
                      </p>
                      {showIntro && (
                        <p className="mt-1 text-sm text-wisen-texto-forte">
                          Depois, {summary.preco} por mês{method === "card" ? " na renovação" : ""}.
                        </p>
                      )}
                      {payingWithPix ? (
                        <p className="mt-1 text-sm text-wisen-texto-forte">
                          Pagamento único, sem renovação automática.
                        </p>
                      ) : (
                        method === "card" && (
                          <p className="mt-1 text-sm text-wisen-texto-forte">
                            Renovação automática.
                          </p>
                        )
                      )}
                      {intro && <ProOfferCountdown seconds={intro.seconds} />}
                    </div>
                  </div>
                  <span className={styles.orderSelected} aria-hidden="true">
                    <Check size={14} strokeWidth={2.75} />
                  </span>
                </div>
              </section>

              <section className={styles.paymentPanel} aria-labelledby="payment-title">
                <h2
                  id="payment-title"
                  className={committed && !pixCode ? "text-lg font-semibold" : "sr-only"}
                >
                  {committed
                    ? "Situação do pagamento"
                    : payingWithPix
                      ? "Pagar com Pix"
                      : method === "card"
                        ? "Cartão de crédito"
                        : "Forma de pagamento"}
                </h2>
                {committed ? (
                  <>
                    {pixCode ? (
                      <CheckoutPixCode pix={pixCode} status={subscriptionStatus(billing)} />
                    ) : (
                      <p role="status" className="mt-4 text-base font-semibold">
                        {subscriptionStatus(billing)}
                      </p>
                    )}
                    {billing.plan === "free" && !billing.subscription?.pix && (
                      <p className="mt-2 max-w-[42ch] text-sm leading-relaxed text-[#C2CCDA]">
                        Assim que o pagamento for aprovado, seu plano será liberado. Você pode
                        acompanhar a situação pelo perfil.
                      </p>
                    )}
                    <Link
                      href={exitHref}
                      className={
                        pixCode ? `${styles.backToPlans} mt-4` : `${styles.paymentAction} mt-6`
                      }
                    >
                      {exitLabel}
                      <ArrowRight aria-hidden="true" className="size-4" />
                    </Link>
                  </>
                ) : billing.enabled && method === "card" ? (
                  <MercadoPagoCardForm
                    id={formId}
                    publicKey={billing.publicKey}
                    busy={busy}
                    onBusyChange={updateBusy}
                    onReadyChange={setCardReady}
                    onFocusedFieldChange={setFocusedField}
                    onToken={(cardToken) => submitPayment({ cardToken })}
                    submitError={error}
                  />
                ) : billing.enabled && method === "pix" ? (
                  <CheckoutPixForm id={formId} busy={busy} onSubmit={createPix} error={error} />
                ) : billing.enabled ? (
                  <fieldset aria-label="Forma de pagamento" className={styles.paymentChoices}>
                    {[
                      {
                        id: "card",
                        Icon: CreditCard,
                        label: "Cartão de crédito",
                        description: "Renovação automática mensal",
                      },
                      {
                        id: "pix",
                        Icon: QrCode,
                        label: "Pix",
                        description: "Um mês de acesso, sem renovação automática",
                      },
                    ].map(({ id, Icon, label, description }) => (
                      <label key={id} className={styles.paymentMethod}>
                        <input
                          type="radio"
                          className="sr-only"
                          name={`${formId}-method`}
                          value={id}
                          checked={methodChoice === id}
                          onChange={() => setMethodChoice(id)}
                        />
                        <Icon size={24} aria-hidden="true" className={styles.methodIcon} />
                        <span className={styles.methodMark} aria-hidden="true">
                          {methodChoice === id && <Check size={15} strokeWidth={3} />}
                        </span>
                        <strong>{label}</strong>
                        <span className={styles.methodDescription}>{description}</span>
                      </label>
                    ))}
                  </fieldset>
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
                  onClick={() => (method ? chooseMethod(null) : switchStep(false))}
                  disabled={busy}
                  className={styles.backToPlans}
                >
                  <ArrowLeft aria-hidden="true" className="size-4 shrink-0" />
                  Voltar
                </button>
                {choosePayment && (
                  <button
                    type="button"
                    disabled={!methodChoice}
                    onClick={() => chooseMethod(methodChoice)}
                    className={`${styles.paymentAction} ${styles.checkoutContinue}`}
                  >
                    Continuar
                    <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
                  </button>
                )}
                {method && (
                  <button
                    type="submit"
                    form={formId}
                    disabled={!billing.enabled || (method === "card" && !cardReady) || busy}
                    aria-busy={busy}
                    aria-describedby={priceId}
                    className={`${styles.paymentAction} ${styles.checkoutContinue}`}
                  >
                    {busy ? "Processando…" : method === "pix" ? "Gerar código Pix" : "Continuar"}
                    <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
                  </button>
                )}
              </footer>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
