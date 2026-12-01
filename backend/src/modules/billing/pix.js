import { transaction } from "../../database/index.js";
import { paidPlans } from "./catalog.js";
import { storeInvoice } from "./invoices.js";

const validityMs = 35 * 60_000;
const finalFailure = new Set(["cancelled", "rejected", "refunded", "charged_back"]);

export function pixPayments(pool, config, provider) {
  const mode = config.BILLING_MODE;

  async function save(remote) {
    if (!remote.id || remote.payment_method_id !== "pix" || remote.currency_id !== "BRL")
      return false;
    const updatedAt = new Date(remote.date_last_updated ?? remote.date_created);
    const approvedAt = new Date(remote.date_approved ?? remote.date_created);
    if (!Number.isFinite(+updatedAt) || !Number.isFinite(+approvedAt)) return false;

    return transaction(pool, async (client) => {
      const {
        rows: [local],
      } = await client.query(
        "SELECT * FROM billing_subscriptions WHERE id::text=$1 AND mode=$2 AND method='pix' FOR UPDATE",
        [remote.external_reference, mode],
      );
      const id = String(remote.id);
      if (
        !local ||
        (local.provider_id && local.provider_id !== id) ||
        Math.round(Number(remote.transaction_amount) * 100) !==
          (local.intro_amount_cents ?? local.amount_cents)
      )
        return false;
      if (local.pix_updated_at > updatedAt) return true;

      const approved = remote.status === "approved";
      const failed = finalFailure.has(remote.status);
      const data = remote.point_of_interaction?.transaction_data;
      const qr =
        remote.status === "pending" && data?.qr_code && data.qr_code_base64
          ? { code: data.qr_code, image: data.qr_code_base64, expiresAt: remote.date_of_expiration }
          : null;
      await client.query(
        `UPDATE billing_subscriptions SET provider_id=$2, state=$3, pix=$4, pix_updated_at=$5,
           synced_at=now(), intro_invoice_id=CASE WHEN $3='paid' AND intro_amount_cents IS NOT NULL
             THEN $2 ELSE intro_invoice_id END
         WHERE id=$1`,
        [local.id, id, approved ? "paid" : failed ? "failed" : "pending", qr, updatedAt],
      );
      if (approved || failed)
        await storeInvoice(client, local.id, id, approved, approvedAt, updatedAt);
      return true;
    });
  }

  function sync(id) {
    return provider(`/v1/payments/${encodeURIComponent(id)}`).then(save);
  }

  async function reconcile(local) {
    if (local.provider_id) return sync(local.provider_id);
    const params = new URLSearchParams({ external_reference: local.id });
    const { results = [] } = await provider(`/v1/payments/search?${params}`);
    const remote = results.find(({ external_reference }) => external_reference === local.id);
    if (remote) return sync(remote.id);
    if (+local.created_at + validityMs <= Date.now()) {
      await pool.query(
        "UPDATE billing_subscriptions SET state='failed' WHERE id=$1 AND provider_id IS NULL",
        [local.id],
      );
    }
  }

  async function create(local, cpf) {
    try {
      const remote = await provider("/v1/payments", {
        method: "POST",
        idempotencyKey: local.id,
        body: {
          external_reference: local.id,
          transaction_amount: (local.intro_amount_cents ?? local.amount_cents) / 100,
          description: `Wisen ${paidPlans[local.plan].name} · 1 mês`,
          payment_method_id: "pix",
          date_of_expiration: new Date(+local.created_at + validityMs).toISOString(),
          notification_url: new URL(
            "/api/billing/webhook?source_news=webhooks",
            config.FRONTEND_URL,
          ).href,
          payer: { email: local.payer_email, identification: { type: "CPF", number: cpf } },
        },
      });
      if (!(await save(remote))) throw new Error("Resposta do pagamento Pix incompleta.");
    } catch (error) {
      const declined = [400, 402, 422].includes(error.providerStatus);
      await pool.query(
        "UPDATE billing_subscriptions SET state=$2 WHERE id=$1 AND state='creating'",
        [local.id, declined ? "failed" : "uncertain"],
      );
      if (declined)
        throw Object.assign(
          new Error("O Pix não pôde ser gerado. Confira o CPF e tente novamente."),
          {
            statusCode: 409,
          },
        );
    }
  }

  return { create, sync, reconcile };
}
