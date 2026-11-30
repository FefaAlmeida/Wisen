import { transaction } from "../../database/index.js";
import { paidPlans } from "./catalog.js";
import { paidPeriod } from "./entitlements.js";
import { mercadoPago } from "./mercado-pago.js";

const ongoing = "state NOT IN ('cancelled', 'failed')";
const providerStates = new Set(["pending", "authorized", "paused", "cancelled"]);
const conflict = (message) => Object.assign(new Error(message), { statusCode: 409 });

function matchesSubscription(remote, local) {
  const recurring = remote.auto_recurring;
  return (
    remote.external_reference === local.id &&
    recurring?.currency_id === "BRL" &&
    Math.round(Number(recurring.transaction_amount) * 100) === local.amount_cents &&
    Number(recurring.frequency) === 1 &&
    recurring.frequency_type === "months"
  );
}

export function billingService(pool, config, provider = mercadoPago(config)) {
  const mode = config.BILLING_MODE;
  const enabled = mode === "test" || mode === "live";

  async function overview(userId) {
    if (!enabled) return { enabled, plan: "free", subscription: null };
    const [period, result] = await Promise.all([
      paidPeriod(pool, userId, mode),
      pool.query(
        `SELECT plan, state FROM billing_subscriptions WHERE user_id=$1 AND mode=$2
         ORDER BY (${ongoing}) DESC, created_at DESC LIMIT 1`,
        [userId, mode],
      ),
    ]);
    const current = result.rows[0];
    return {
      enabled,
      testMode: mode === "test",
      publicKey: config.MERCADO_PAGO_PUBLIC_KEY,
      plan: period?.plan ?? "free",
      paidUntil: period?.period_end ?? null,
      subscription: current ?? null,
    };
  }

  async function saveSubscription(remote) {
    if (!remote.id || !providerStates.has(remote.status)) return null;
    return transaction(pool, async (client) => {
      const { rows } = await client.query(
        "SELECT * FROM billing_subscriptions WHERE id::text=$1 AND mode=$2 FOR UPDATE",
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
      await client.query(
        "UPDATE billing_subscriptions SET state=$2, provider_id=$3, synced_at=now() WHERE id=$1",
        [local.id, state, String(remote.id)],
      );
      return { ...local, state, provider_id: String(remote.id) };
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
    const payment = invoice.payment;
    const approved =
      payment?.status === "approved" &&
      invoice.currency_id === "BRL" &&
      Math.round(Number(invoice.transaction_amount) * 100) === local.amount_cents;
    await pool.query(
      `INSERT INTO billing_invoices(subscription_id,provider_id,approved,period_start,period_end,provider_updated_at)
       VALUES($1,$2,$3,$4,($4::timestamptz AT TIME ZONE 'UTC' + interval '1 month') AT TIME ZONE 'UTC',$5)
       ON CONFLICT(subscription_id,provider_id) DO UPDATE SET approved=excluded.approved,
         period_start=excluded.period_start, period_end=excluded.period_end,
         provider_updated_at=excluded.provider_updated_at
       WHERE excluded.provider_updated_at>=billing_invoices.provider_updated_at`,
      [local.id, String(invoice.id), approved, startsAt, updatedAt],
    );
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
    async subscribe(userId, { plan, cardToken }) {
      if (!enabled) throw conflict("O checkout está indisponível.");
      const { amountCents, name } = paidPlans[plan];
      const sale = await transaction(pool, async (client) => {
        const user = (
          await client.query("SELECT email FROM users WHERE id=$1 AND active FOR UPDATE", [userId])
        ).rows[0];
        if (!user) throw conflict("Conta indisponível.");
        if (await paidPeriod(client, userId, mode))
          throw conflict("Sua conta já tem um plano válido para este período.");
        const existing = (
          await client.query(
            `SELECT id FROM billing_subscriptions WHERE user_id=$1 AND mode=$2 AND ${ongoing}`,
            [userId, mode],
          )
        ).rows[0];
        if (existing) return null;
        return (
          await client.query(
            `INSERT INTO billing_subscriptions(user_id,mode,plan,amount_cents,payer_email,state)
             VALUES($1,$2,$3,$4,$5,'creating') RETURNING id,payer_email`,
            [userId, mode, plan, amountCents, user.email],
          )
        ).rows[0];
      });
      if (!sale) return overview(userId);
      try {
        const remote = await provider("/preapproval", {
          method: "POST",
          body: {
            reason: `Wisen ${name}`,
            external_reference: sale.id,
            payer_email: sale.payer_email,
            card_token_id: cardToken,
            auto_recurring: {
              frequency: 1,
              frequency_type: "months",
              transaction_amount: amountCents / 100,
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
      if (!local) return;
      return local.provider_id
        ? syncSubscription(local.provider_id)
        : reconcileWithoutProviderId(local);
    },
  };
}
