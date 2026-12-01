import { z } from "zod";
import { QUEUES } from "../../shared.js";
import { verifiedNotification } from "./mercado-pago.js";
import { billingService } from "./service.js";

const eventTypes = new Set([
  "subscription_preapproval",
  "subscription_authorized_payment",
  "payment",
]);

export function billingController(app, pool, boss, config) {
  const service = billingService(pool, config);
  const secured = { preHandler: app.authenticateClient };
  app.get("/api/billing", secured, (req) => service.overview(req.user.id));
  app.get("/api/billing/offer", async (_req, reply) => {
    reply.header("Cache-Control", "no-store");
    return { offer: await service.offer() };
  });
  app.post(
    "/api/billing/subscribe",
    {
      ...secured,
      config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
      schema: {
        body: z.strictObject({
          plan: z.enum(["pro", "max"]),
          cardToken: z.string().regex(/^[a-zA-Z0-9_-]{1,256}$/),
          offerEndsAt: z.iso.datetime().optional(),
        }),
      },
    },
    (req) => service.subscribe(req.user.id, req.body),
  );
  app.post(
    "/api/billing/pix",
    {
      ...secured,
      config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
      schema: {
        body: z.strictObject({
          plan: z.enum(["pro", "max"]),
          cpf: z.string().regex(/^\d{11}$/),
          offerEndsAt: z.iso.datetime().optional(),
        }),
      },
    },
    (req) => service.subscribe(req.user.id, req.body),
  );
  app.post("/api/billing/cancel", secured, (req) => service.cancel(req.user.id));
  app.post("/api/billing/webhook", async (req, reply) => {
    const resource = req.query["data.id"];
    if (
      config.BILLING_MODE === "off" ||
      typeof resource !== "string" ||
      !verifiedNotification({
        resource,
        requestId: req.headers["x-request-id"],
        signature: req.headers["x-signature"],
        secret: config.MERCADO_PAGO_WEBHOOK_SECRET,
      })
    )
      return reply.code(401).send({ message: "Notificação inválida." });

    const { type, live_mode: liveMode } = req.body ?? {};
    if (
      eventTypes.has(type) &&
      (typeof liveMode !== "boolean" || liveMode === (config.BILLING_MODE === "live"))
    )
      await boss.send(
        QUEUES.billing,
        { type, id: resource },
        {
          singletonKey: `${type}:${resource}`,
          singletonSeconds: 15,
        },
      );
    return reply.code(200).send({ received: true });
  });
}

export async function startBillingWorker(pool, boss, config) {
  if (config.BILLING_MODE === "off") return;
  const service = billingService(pool, config);
  await boss.work(QUEUES.billing, async ([job]) => {
    const { type, id } = job.data;
    if (type === "reconcile") {
      await service.reconcile((local) =>
        boss.send(
          QUEUES.billing,
          { type: "local", id: local },
          {
            singletonKey: local,
            singletonSeconds: 120,
          },
        ),
      );
    } else if (type === "local") await service.syncLocal(id);
    else await service.syncResource(type, id);
  });
  await boss.schedule(QUEUES.billing, "*/3 * * * *", { type: "reconcile" });
}
