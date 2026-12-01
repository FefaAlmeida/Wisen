export const introAmountCents = 200;

export async function proOffer(db, mode, userId = null) {
  if (mode === "off") return null;
  const { rows } = await db.query(
    `SELECT starts_at + interval '24 hours' AS "endsAt", statement_timestamp() AS "serverNow"
     FROM billing_pro_offers
     WHERE mode=$1 AND starts_at<=statement_timestamp()
       AND starts_at + interval '24 hours'>statement_timestamp()
       AND NOT EXISTS (
         SELECT 1 FROM billing_subscriptions s JOIN billing_invoices i
           ON i.subscription_id=s.id AND i.provider_id=s.intro_invoice_id
         WHERE s.mode=$1 AND s.user_id=$2 AND s.intro_amount_cents IS NOT NULL AND i.approved
       )`,
    [mode, userId],
  );
  return rows[0] ? { ...rows[0], amountCents: introAmountCents } : null;
}
