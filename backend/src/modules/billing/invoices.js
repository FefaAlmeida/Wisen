export async function storeInvoice(db, subscriptionId, providerId, approved, startsAt, updatedAt) {
  await db.query(
    `INSERT INTO billing_invoices(subscription_id,provider_id,approved,period_start,period_end,provider_updated_at)
     VALUES($1,$2,$3,$4,($4::timestamptz AT TIME ZONE 'UTC' + interval '1 month') AT TIME ZONE 'UTC',$5)
     ON CONFLICT(subscription_id,provider_id) DO UPDATE SET approved=excluded.approved,
       period_start=excluded.period_start, period_end=excluded.period_end,
       provider_updated_at=excluded.provider_updated_at
     WHERE excluded.provider_updated_at>=billing_invoices.provider_updated_at`,
    [subscriptionId, providerId, approved, startsAt, updatedAt],
  );
}
