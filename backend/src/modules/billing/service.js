import { transaction } from "../../database/index.js";
import { paidPlans } from "./catalog.js";
import { paidPeriod } from "./entitlements.js";
import { storeInvoice } from "./invoices.js";
import { mercadoPago } from "./mercado-pago.js";
import { proOffer } from "./offer.js";
import { pixPayments } from "./pix.js";

const ongoing = "state NOT IN ('cancelled', 'failed', 'paid')";
const providerStates = new Set(["pending", "authorized", "paused", "cancelled"]);
const conflict = (message) => Object.assign(new Error(message), { statusCode: 409 });

function matchesSubscription(remote, local) {
  const recurring = remote.auto_recurring;
  const amount = Math.round(Number(recurring?.transaction_amount) * 100);
  return (
    remote.external_reference === local.id &&
    recurring?.currency_id === "BRL" &&
    (amount === (local.intro_amount_cents ?? local.amount_cents) ||
      (local.intro_invoice_id && amount === local.amount_cents)) &&
    Number(recurring.frequency) === 1 &&
    recurring.frequency_type === "months"
  );
}

export function billingService(pool, config, provider = mercadoPago(config)) {
  const mode = config.BILLING_MODE;
  const enabled = mode === "test" || mode === "live";
  const pix = pixPayments(pool, config, provider);

  async function overview(userId) {
    if (!enabled) return { enabled, plan: "free", subscription: null };
    const [period, result, offer] = await Promise.all([
      paidPeriod(pool, userId, mode),
      pool.query(
        `SELECT plan, state, method, intro_amount_cents AS "introAmountCents", pix FROM billing_subscriptions WHERE user_id=$1 AND mode=$2
         ORDER BY (${ongoing}) DESC, created_at DESC LIMIT 1`,
        [userId, mode],
      ),
      proOffer(pool, mode, userId),
    ]);
    const current = result.rows[0];
    return {
      enabled,
      testMode: mode === "test",
      publicKey: config.MERCADO_PAGO_PUBLIC_KEY,
      plan: period?.plan ?? "free",
      paidUntil: period?.period_end ?? null,
      subscription: current ?? null,
      offer,
    };
  }

  async function saveSubscription(remote) {
    if (!remote.id || !providerStates.has(remote.status)) return null;
    return transaction(pool, async (client) => {
      const { rows } = await client.query(
        "SELECT * FROM billing_subscriptions WHERE id::text=$1 AND mode=$2 AND method='card' FOR UPDATE",
        [remote.external_reference, mode],
      );
      const local = rows[0];
      if (
        !local ||
        !matchesSubscription(remote, local) ||
        (local.provider_id && local.provider_id !== String(remote.id))
      )
        return null;
      const state =
        local.state === "cancelled" || remote.status === "cancelled"
          ? "cancelled"
          : local.state === "cancelling"
            ? "cancelling"
            : remote.status;
      const priceRestored =
        local.intro_amount_cents !== null &&
        Math.round(Number(remote.auto_recurring.transaction_amount) * 100) === local.amount_cents;
      const {
        rows: [saved],
      } = await client.query(
        `UPDATE billing_subscriptions SET state=$2, provider_id=$3, synced_at=now(),
           intro_renewed_at=CASE WHEN $4 THEN COALESCE(intro_renewed_at, now()) ELSE intro_renewed_at END
         WHERE id=$1 RETURNING *`,
        [local.id, state, String(remote.id), priceRestored],
      );
      return saved;
    });
  }

  async function saveInvoice(local, invoice) {
    const startsAt = new Date(invoice.debit_date);
    const updatedAt = new Date(invoice.last_modified ?? invoice.date_created ?? Date.now());
    if (
      !invoice.id ||
      !invoice.debit_date ||
      !Number.isFinite(startsAt.getTime()) ||
      !Number.isFinite(updatedAt.getTime()) ||
      String(invoice.preapproval_id) !== local.provider_id
    )
      return;
    await transaction(pool, async (client) => {
      const {
        rows: [current],
      } = await client.query("SELECT * FROM billing_subscriptions WHERE id=$1 FOR UPDATE", [
        local.id,
      ]);
      if (!current) return;
      const id = String(invoice.id);
      const amount = Math.round(Number(invoice.transaction_amount) * 100);
      const payment = invoice.payment;
      const intro = current.intro_amount_cents;
      const validCurrency = invoice.currency_id === "BRL";
      const firstInvoice =
        intro &&
        amount === intro &&
        validCurrency &&
        (!current.intro_invoice_id || current.intro_invoice_id === id);
      const fullPrice =
        amount === current.amount_cents &&
        (!intro || (current.intro_invoice_id && current.intro_invoice_id !== id));
      const approved =
        payment?.status === "approved" && validCurrency && (firstInvoice || fullPrice);
      if (
        firstInvoice &&
        !current.intro_invoice_id &&
        (approved || (invoice.status === "processed" && payment?.status === "rejected"))
      ) {
        await client.query("UPDATE billing_subscriptions SET intro_invoice_id=$2 WHERE id=$1", [
          current.id,
          id,
        ]);
      }
      await storeInvoice(client, current.id, id, Boolean(approved), startsAt, updatedAt);
    });
    await restoreRecurringPrice(local);
  }

  async function restoreRecurringPrice(local) {
    if (!local.intro_amount_cents || local.intro_renewed_at) return;
    await transaction(pool, async (client) => {
      const {
        rows: [current],
      } = await client.query("SELECT * FROM billing_subscriptions WHERE id=$1 FOR UPDATE", [
        local.id,
      ]);
      if (!current?.intro_invoice_id || current.intro_renewed_at || current.state !== "authorized")
        return;
      const path = subscriptionPath(current.provider_id);
      const price = current.amount_cents / 100;
      const remote = await provider(path, {
        method: "PUT",
        body: { auto_recurring: { transaction_amount: price, currency_id: "BRL" } },
      });
      if (
        Math.round(Number(remote.auto_recurring?.transaction_amount) * 100) !== current.amount_cents
      )
        throw new Error("O Mercado Pago não confirmou o valor da renovação do Pro.");
      await client.query("UPDATE billing_subscriptions SET intro_renewed_at=now() WHERE id=$1", [
        current.id,
      ]);
    });
  }

  function subscriptionPath(id) {
    return `/preapproval/${encodeURIComponent(id)}`;
  }

  async function syncSubscription(id, syncInvoices = true) {
    const local = await saveSubscription(await provider(subscriptionPath(id)));
    if (!local) return;
    if (local.state === "cancelling") {
      const remote = await provider(subscriptionPath(id), {
        method: "PUT",
        body: { status: "cancelled" },
      });
      await saveSubscription(remote);
    }
    await restoreRecurringPrice(local);
    if (!syncInvoices) return;
    const path = `/authorized_payments/search?preapproval_id=${encodeURIComponent(id)}`;
    const limit = 25;
    for (let offset = 0; ; offset += limit) {
      const { results = [], paging } = await provider(`${path}&limit=${limit}&offset=${offset}`);
      for (const invoice of results) await saveInvoice(local, invoice);
      if (!results.length || offset + results.length >= (paging?.total ?? results.length)) break;
    }
  }

  async function reconcileWithoutProviderId(local) {
    const params = new URLSearchParams({ payer_email: local.payer_email, limit: "25" });
    for (let offset = 0; ; offset += 25) {
      params.set("offset", String(offset));
      const { results = [], paging } = await provider(`/preapproval/search?${params}`);
      const match = results.find((remote) => remote.external_reference === local.id);
      if (match) {
        await syncSubscription(match.id);
        return;
      }
      if (!results.length || offset + results.length >= (paging?.total ?? results.length)) break;
    }
    await pool.query("UPDATE billing_subscriptions SET synced_at=now() WHERE id=$1", [local.id]);
  }

  return {
    overview,
    offer: () => proOffer(pool, mode),
    async subscribe(userId, { plan, cardToken, cpf, offerEndsAt }) {
      if (!enabled) throw conflict("O checkout está indisponível.");
      const { amountCents, name } = paidPlans[plan];
      const method = cpf ? "pix" : "card";
      const sale = await transaction(pool, async (client) => {
        const user = (
          await client.query("SELECT email FROM users WHERE id=$1 AND active FOR UPDATE", [userId])
        ).rows[0];
        if (!user) throw conflict("Conta indisponível.");
        const existing = (
          await client.query(
            `SELECT id FROM billing_subscriptions WHERE user_id=$1 AND mode=$2 AND ${ongoing}`,
            [userId, mode],
          )
        ).rows[0];
        if (await paidPeriod(client, userId, mode))
          throw conflict("Sua conta já tem um plano válido para este período.");
        if (existing) return null;
        const offer = plan === "pro" && offerEndsAt ? await proOffer(client, mode, userId) : null;
        if (offerEndsAt && offer?.endsAt.toISOString() !== offerEndsAt)
          throw conflict(
            "A oferta de R$ 2,00 não está mais disponível. Confira o preço e confirme novamente.",
          );
        return (
          await client.query(
            `INSERT INTO billing_subscriptions(user_id,mode,plan,amount_cents,payer_email,state,method,intro_amount_cents)
             VALUES($1,$2,$3,$4,$5,'creating',$6,$7) RETURNING *`,
            [userId, mode, plan, amountCents, user.email, method, offer?.amountCents ?? null],
          )
        ).rows[0];
      });
      if (!sale) return overview(userId);
      if (method === "pix") {
        await pix.create(sale, cpf);
        return overview(userId);
      }
      try {
        const remote = await provider("/preapproval", {
          method: "POST",
          body: {
            reason: sale.intro_amount_cents
              ? `Wisen ${name} · primeiro mês promocional`
              : `Wisen ${name}`,
            external_reference: sale.id,
            payer_email: sale.payer_email,
            card_token_id: cardToken,
            auto_recurring: {
              frequency: 1,
              frequency_type: "months",
              transaction_amount: (sale.intro_amount_cents ?? amountCents) / 100,
              currency_id: "BRL",
            },
            back_url: new URL("/pagamento", config.FRONTEND_URL).href,
            status: "authorized",
          },
        });
        if (!(await saveSubscription(remote)))
          throw new Error("Resposta da assinatura incompleta.");
      } catch (error) {
        const declined = [400, 402, 422].includes(error.providerStatus);
        await pool.query(
          "UPDATE billing_subscriptions SET state=$2 WHERE id=$1 AND state='creating'",
          [sale.id, declined ? "failed" : "uncertain"],
        );
        if (declined)
          throw conflict(
            "O cartão não pôde ser autorizado. Confira os dados ou tente outro cartão.",
          );
      }
      return overview(userId);
    },
    async cancel(userId) {
      if (!enabled) throw conflict("O gerenciamento de assinaturas está indisponível.");
      const local = await transaction(pool, async (client) => {
        await client.query("SELECT id FROM users WHERE id=$1 FOR UPDATE", [userId]);
        const { rows } = await client.query(
          `SELECT * FROM billing_subscriptions WHERE user_id=$1 AND mode=$2 AND ${ongoing} FOR UPDATE`,
          [userId, mode],
        );
        const subscription = rows[0];
        if (!subscription) return null;
        if (subscription.method === "pix")
          throw conflict("O Pix vence automaticamente e não tem renovação.");
        if (!subscription.provider_id)
          throw conflict("A assinatura ainda está em confirmação. Aguarde antes de cancelar.");
        if (subscription.state === "cancelling") return null;
        await client.query("UPDATE billing_subscriptions SET state='cancelling' WHERE id=$1", [
          subscription.id,
        ]);
        return subscription;
      });
      if (local) {
        try {
          const remote = await provider(subscriptionPath(local.provider_id), {
            method: "PUT",
            body: { status: "cancelled" },
          });
          await saveSubscription(remote);
        } catch {
          // O worker confirma a situação no provedor antes de retomar o cancelamento.
        }
      }
      return overview(userId);
    },
    async syncResource(type, id) {
      if (type === "payment") return pix.sync(id);
      if (type === "subscription_preapproval") return syncSubscription(id, false);
      const invoice = await provider(`/authorized_payments/${encodeURIComponent(id)}`);
      if (!invoice.preapproval_id) return;
      const local = await saveSubscription(
        await provider(subscriptionPath(invoice.preapproval_id)),
      );
      if (local) await saveInvoice(local, invoice);
    },
    async reconcile(scheduleSubscription) {
      const { rows } = await pool.query(
        `SELECT id FROM billing_subscriptions WHERE mode=$1 AND ${ongoing}
         AND synced_at<now()-interval '3 minutes' ORDER BY synced_at LIMIT 200`,
        [mode],
      );
      for (const row of rows) await scheduleSubscription(row.id);
    },
    async syncLocal(id) {
      const { rows } = await pool.query(
        "UPDATE billing_subscriptions SET synced_at=now() WHERE id=$1 AND mode=$2 RETURNING *",
        [id, mode],
      );
      const local = rows[0];
      if (!local || ["paid", "failed", "cancelled"].includes(local.state)) return;
      if (local.method === "pix") return pix.reconcile(local);
      return local.provider_id
        ? syncSubscription(local.provider_id)
        : reconcileWithoutProviderId(local);
    },
  };
}
