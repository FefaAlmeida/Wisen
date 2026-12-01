import { createHmac, timingSafeEqual } from "node:crypto";

export function verifiedNotification({ resource, requestId, signature, secret }) {
  if (
    !secret ||
    typeof resource !== "string" ||
    !/^[a-z0-9_-]{1,100}$/i.test(resource) ||
    typeof requestId !== "string" ||
    !requestId ||
    typeof signature !== "string"
  )
    return false;
  const fields = Object.fromEntries(signature.split(",").map((field) => field.trim().split("=")));
  if (!/^\d{10,16}$/.test(fields.ts ?? "") || !/^[a-f0-9]{64}$/i.test(fields.v1 ?? ""))
    return false;
  const manifest = `id:${resource.toLowerCase()};request-id:${requestId};ts:${fields.ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest();
  return timingSafeEqual(expected, Buffer.from(fields.v1, "hex"));
}

export function mercadoPago(config, request = fetch) {
  return async function provider(path, { method = "GET", body, idempotencyKey } = {}) {
    const response = await request(new URL(path, "https://api.mercadopago.com"), {
      method,
      headers: {
        Authorization: `Bearer ${config.MERCADO_PAGO_ACCESS_TOKEN}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(idempotencyKey ? { "X-Idempotency-Key": idempotencyKey } : {}),
        ...(config.BILLING_MODE === "test" ? { "X-scope": "stage" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      redirect: "error",
      signal: AbortSignal.timeout(6500),
    });
    if (!response.ok)
      throw Object.assign(new Error("O Mercado Pago não confirmou a operação."), {
        providerStatus: response.status,
      });
    return response.json();
  };
}
