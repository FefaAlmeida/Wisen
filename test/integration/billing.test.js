import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { buildApp } from "../../backend/src/app.js";
import { createPool } from "../../backend/src/database/index.js";
import { requirePaidPeriod } from "../../backend/src/modules/billing/entitlements.js";
import { verifiedNotification } from "../../backend/src/modules/billing/mercado-pago.js";
import { billingService } from "../../backend/src/modules/billing/service.js";
import { taskService } from "../../backend/src/modules/generation/tasks.js";

const pool = createPool(process.env.TEST_DATABASE_URL);
after(() => pool.end());
const config = {
  NODE_ENV: "test",
  FRONTEND_URL: "https://wisen.example.test",
  BILLING_MODE: "test",
  BILLING_ENFORCE_PLANS: true,
  MERCADO_PAGO_PUBLIC_KEY: "sandbox-public-key",
  MERCADO_PAGO_WEBHOOK_SECRET: "sandbox-signing-secret",
};

async function account() {
  const {
    rows: [user],
  } = await pool.query(
    "INSERT INTO users(name,email) VALUES('Conta de teste',$1) RETURNING id, email",
    [`billing-${randomUUID()}@example.test`],
  );
  return user;
}

function fakeProvider({ result } = {}) {
  let creates = 0;
  let priceUpdates = 0;
  let subscription;
  let invoice;
  async function provider(path, options) {
    if (path === "/preapproval") {
      creates++;
      const { body } = options;
      assert.equal(body.auto_recurring.currency_id, "BRL");
      assert.equal(body.auto_recurring.frequency_type, "months");
      assert.equal(body.card_token_id, "test-token");
      subscription = { ...body, id: randomUUID() };
      if (result === "declined")
        throw Object.assign(new Error("Cartão recusado"), { providerStatus: 422 });
      if (result === "timeout") throw new Error("Resposta perdida");
      return subscription;
    }
    if (path.startsWith("/preapproval/search?")) return { results: [subscription] };
    if (path.startsWith("/authorized_payments/search?"))
      return { results: invoice ? [invoice] : [] };
    if (path.startsWith("/authorized_payments/")) return invoice;
    if (path === `/preapproval/${subscription.id}`) {
      if (options?.method === "PUT") {
        if (options.body.status) subscription.status = options.body.status;
        if (options.body.auto_recurring) {
          Object.assign(subscription.auto_recurring, options.body.auto_recurring);
          priceUpdates++;
          if (result === "renewal-timeout") throw new Error("Resposta perdida na renovação");
        }
      }
      return subscription;
    }
    throw new Error(`Requisição inesperada: ${path}`);
  }

  return {
    provider,
    get creates() {
      return creates;
    },
    get priceUpdates() {
      return priceUpdates;
    },
    get subscription() {
      return subscription;
    },
    bill(status, debitDate = new Date(Date.now() - 60000)) {
      invoice = {
        id: randomUUID(),
        preapproval_id: subscription.id,
        debit_date: debitDate.toISOString(),
        transaction_amount: subscription.auto_recurring.transaction_amount,
        currency_id: "BRL",
        payment: { status },
      };
      return invoice;
    },
  };
}

test("assinatura concorrente cria uma única cobrança e só libera após fatura aprovada", async () => {
  const user = await account();
  const remote = fakeProvider();
  const service = billingService(pool, config, remote.provider);
  const checkout = { plan: "pro", cardToken: "test-token" };
  await Promise.all([service.subscribe(user.id, checkout), service.subscribe(user.id, checkout)]);
  assert.equal(remote.creates, 1);
  assert.equal(remote.subscription.auto_recurring.transaction_amount, 19.99);
  assert.equal((await service.overview(user.id)).plan, "free");
  await assert.rejects(requirePaidPeriod(pool, user.id, config), { code: "PLAN_REQUIRED" });

  const pending = remote.bill("pending");
  await service.syncResource("subscription_authorized_payment", pending.id);
  assert.equal((await service.overview(user.id)).plan, "free");

  const approved = remote.bill("approved");
  await service.syncResource("subscription_authorized_payment", approved.id);
  await service.syncResource("subscription_authorized_payment", approved.id);
  assert.equal((await service.overview(user.id)).plan, "pro");
  assert.equal((await requirePaidPeriod(pool, user.id, config)).quota, 100);
  const cancelled = await service.cancel(user.id);
  assert.equal(cancelled.subscription.state, "cancelled");
  assert.equal(cancelled.plan, "pro");
  assert.ok(cancelled.paidUntil);
  await assert.rejects(service.subscribe(user.id, checkout), { statusCode: 409 });
});

test("timeout mantém uma única tentativa e recupera assinatura e cota Max pelo provedor", async () => {
  const user = await account();
  const remote = fakeProvider({ result: "timeout" });
  const service = billingService(pool, config, remote.provider);
  const checkout = { plan: "max", cardToken: "test-token" };
  const status = await service.subscribe(user.id, checkout);
  assert.equal(status.subscription.state, "uncertain");
  await service.subscribe(user.id, checkout);
  assert.equal(remote.creates, 1);
  assert.equal(remote.subscription.auto_recurring.transaction_amount, 49.99);
  remote.bill("approved");
  await service.syncLocal(remote.subscription.external_reference);
  assert.equal((await requirePaidPeriod(pool, user.id, config)).quota, 500);
});

test("recusa não libera acesso e permite enviar novo cartão", async () => {
  const user = await account();
  const remote = fakeProvider({ result: "declined" });
  const service = billingService(pool, config, remote.provider);
  await assert.rejects(service.subscribe(user.id, { plan: "pro", cardToken: "test-token" }), {
    statusCode: 409,
  });
  const status = await service.overview(user.id);
  assert.equal(status.plan, "free");
  assert.equal(status.subscription.state, "failed");
  const next = fakeProvider();
  await billingService(pool, config, next.provider).subscribe(user.id, {
    plan: "max",
    cardToken: "test-token",
  });
  assert.equal(next.creates, 1);
});

test("webhook exige assinatura válida e usa o recurso informado na URL", async () => {
  const resource = "preapproval-example";
  const requestId = randomUUID();
  const secret = config.MERCADO_PAGO_WEBHOOK_SECRET;
  const ts = "1732449600";
  const digest = createHmac("sha256", secret)
    .update(`id:${resource};request-id:${requestId};ts:${ts};`)
    .digest("hex");
  const signature = `ts=${ts},v1=${digest}`;
  assert.ok(verifiedNotification({ resource, requestId, signature, secret }));
  assert.equal(verifiedNotification({ resource: "other", requestId, signature, secret }), false);

  const jobs = [];
  const app = await buildApp({
    pool,
    boss: { send: async (_queue, payload) => jobs.push(payload) },
    config,
    logger: false,
  });
  try {
    const event = {
      method: "POST",
      url: `/api/billing/webhook?data.id=${resource}`,
      payload: { type: "subscription_preapproval", live_mode: false, data: { id: "ignore-body" } },
      headers: { "x-request-id": requestId },
    };
    assert.equal((await app.inject(event)).statusCode, 401);
    assert.equal(
      (await app.inject({ ...event, headers: { ...event.headers, "x-signature": signature } }))
        .statusCode,
      200,
    );
    assert.deepEqual(jobs, [{ type: "subscription_preapproval", id: resource }]);
  } finally {
    await app.close();
  }
});

test("a última vaga da cota mensal é atômica e a falha libera a reserva", async () => {
  const user = await account();
  const remote = fakeProvider();
  const service = billingService(pool, config, remote.provider);
  await service.subscribe(user.id, { plan: "pro", cardToken: "test-token" });
  const invoice = remote.bill("approved");
  await service.syncResource("subscription_authorized_payment", invoice.id);
  const { id, period_start: startsAt } = await requirePaidPeriod(pool, user.id, config);
  await pool.query(
    `WITH prior AS (
       INSERT INTO generation_tasks(user_id,operation,cache_key,input,status)
       SELECT $1,'concept',gen_random_uuid()::text,'{}','completed' FROM generate_series(1,99)
       RETURNING id
     )
     INSERT INTO billing_generation_usage(task_id,subscription_id,period_start)
     SELECT id,$2,$3 FROM prior`,
    [user.id, id, startsAt],
  );
  const targets = (
    await pool.query(
      `INSERT INTO concepts(name)
     SELECT 'Conceito ' || gen_random_uuid() FROM generate_series(1,2) RETURNING id`,
    )
  ).rows;
  const tasks = taskService(pool, { send: async () => {} }, { ...config, AI_PROVIDER: "mock" });
  const requests = targets.map(({ id: conceptId }) => ({ operation: "concept", conceptId }));
  const results = await Promise.allSettled(requests.map((body) => tasks.create(user.id, body)));
  const success = results.findIndex(({ status }) => status === "fulfilled");
  const failure = results.findIndex(({ status }) => status === "rejected");
  assert.equal(results[failure].reason.code, "MONTHLY_PLAN_LIMIT");
  const task = results[success].value;
  assert.equal((await tasks.create(user.id, requests[success])).id, task.id);
  await pool.query("UPDATE generation_tasks SET status='failed' WHERE id=$1", [task.id]);
  assert.ok((await tasks.create(user.id, requests[failure])).id);
});

test("oferta serve o mesmo prazo, preserva a primeira fatura e restaura a renovação do cartão", async () => {
  await pool.query("INSERT INTO billing_pro_offers(mode,starts_at) VALUES('test',now())");
  try {
    const user = await account();
    const remote = fakeProvider({ result: "renewal-timeout" });
    const service = billingService(pool, config, remote.provider);
    const offer = await service.offer();
    const offerEndsAt = offer.endsAt.toISOString();
    assert.equal(offer.amountCents, 200);
    assert.equal((await service.overview(user.id)).offer.endsAt.toISOString(), offerEndsAt);
    await service.subscribe(user.id, { plan: "pro", cardToken: "test-token", offerEndsAt });
    assert.equal(remote.subscription.auto_recurring.transaction_amount, 2);

    const pending = remote.bill("pending");
    await service.syncResource("subscription_authorized_payment", pending.id);
    assert.equal(remote.subscription.auto_recurring.transaction_amount, 2);

    const first = remote.bill("approved");
    await assert.rejects(service.syncResource("subscription_authorized_payment", first.id), {
      message: "Resposta perdida na renovação",
    });
    assert.equal(remote.subscription.auto_recurring.transaction_amount, 19.99);
    await service.syncResource("subscription_authorized_payment", first.id);
    assert.equal(remote.priceUpdates, 1);
    const active = await service.overview(user.id);
    assert.equal(active.plan, "pro");
    assert.equal(active.offer, null);

    const renewal = remote.bill("approved", new Date("2028-01-15T00:00:00.000Z"));
    await service.syncLocal(remote.subscription.external_reference);
    const { rows } = await pool.query(
      "SELECT approved FROM billing_invoices WHERE provider_id=$1",
      [renewal.id],
    );
    assert.equal(rows[0].approved, true);

    await pool.query(
      "UPDATE billing_pro_offers SET starts_at=now()-interval '25 hours' WHERE mode='test'",
    );
    const secondUser = await account();
    const checkout = { plan: "pro", cardToken: "test-token" };
    await assert.rejects(service.subscribe(secondUser.id, { ...checkout, offerEndsAt }), {
      statusCode: 409,
    });
    assert.equal(await service.offer(), null);
    assert.equal(remote.creates, 1);
    await service.subscribe(secondUser.id, checkout);
    assert.equal(remote.subscription.auto_recurring.transaction_amount, 19.99);
  } finally {
    await pool.query("DELETE FROM billing_pro_offers WHERE mode='test'");
  }
});

test("Pix cria uma cobrança avulsa, restaura o QR e libera um mês após a confirmação", async () => {
  await pool.query("INSERT INTO billing_pro_offers(mode,starts_at) VALUES('test',now())");
  try {
    const user = await account();
    const cpf = "12345678909";
    let payment;
    let charges = 0;
    let paymentId = 100;
    const service = billingService(pool, config, async (path, request) => {
      if (path === "/v1/payments") {
        charges++;
        const { body, idempotencyKey } = request;
        assert.equal(idempotencyKey, body.external_reference);
        assert.equal(body.payment_method_id, "pix");
        assert.deepEqual(body.payer, {
          email: user.email,
          identification: { type: "CPF", number: cpf },
        });
        payment = {
          ...body,
          id: ++paymentId,
          currency_id: "BRL",
          status: "pending",
          date_created: new Date().toISOString(),
          point_of_interaction: {
            transaction_data: { qr_code: "codigo", qr_code_base64: "dGVzdGU=" },
          },
        };
        return payment;
      }
      assert.equal(path, `/v1/payments/${payment.id}`);
      return payment;
    });
    const offerEndsAt = (await service.offer()).endsAt.toISOString();
    const checkout = { plan: "pro", cpf, offerEndsAt };
    await Promise.all([service.subscribe(user.id, checkout), service.subscribe(user.id, checkout)]);
    assert.equal(charges, 1);
    assert.equal(payment.transaction_amount, 2);
    const pending = await service.overview(user.id);
    assert.equal(pending.plan, "free");
    assert.equal(pending.subscription.pix.code, "codigo");
    await assert.rejects(service.cancel(user.id), { statusCode: 409 });

    payment = {
      ...payment,
      status: "approved",
      date_approved: new Date(Date.now() - 1000).toISOString(),
    };
    await service.syncResource("payment", String(payment.id));
    const paid = await service.overview(user.id);
    assert.equal(paid.plan, "pro");
    assert.equal(paid.subscription.state, "paid");
    assert.equal(paid.subscription.pix, null);
    assert.equal(paid.offer, null);
    assert.ok(+paid.paidUntil - Date.now() > 27 * 86400000);
    await assert.rejects(service.subscribe(user.id, checkout), { statusCode: 409 });

    payment = {
      ...payment,
      status: "refunded",
      date_last_updated: new Date(Date.now() + 1000).toISOString(),
    };
    await service.syncResource("payment", String(payment.id));
    assert.equal((await service.overview(user.id)).plan, "free");
  } finally {
    await pool.query("DELETE FROM billing_pro_offers WHERE mode='test'");
  }
});
