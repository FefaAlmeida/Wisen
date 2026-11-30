import { paidPlans } from "./catalog.js";

export async function paidPeriod(db, userId, mode) {
  return (
    await db.query(
      `SELECT s.id, s.plan, i.period_start, i.period_end
       FROM billing_subscriptions s JOIN billing_invoices i ON i.subscription_id=s.id
       WHERE s.user_id=$1 AND s.mode=$2 AND i.approved
         AND i.period_start<=now() AND i.period_end>now()
       ORDER BY i.period_start DESC, i.period_end DESC LIMIT 1`,
      [userId, mode],
    )
  ).rows[0];
}

export async function requirePaidPeriod(db, userId, config) {
  if (!config.BILLING_ENFORCE_PLANS) return null;
  const period = await paidPeriod(db, userId, config.BILLING_MODE);
  if (!period)
    throw Object.assign(new Error("Este recurso está disponível nos planos Pro e Max."), {
      statusCode: 403,
      code: "PLAN_REQUIRED",
    });
  return { ...period, quota: paidPlans[period.plan].quota };
}
