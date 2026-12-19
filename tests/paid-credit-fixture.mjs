// Cross-repository fixture. Use only in a dedicated Node test process.
// The landing test doubles handle Stripe and storage. The caller supplies
// the actual in-process relay payment handler for signed delivery.
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { install, call, signedEvent } from "./mocks.mjs";
import billing from "../api/_billing.js";
import checkout from "../api/credits-checkout.js";
import webhook from "../api/stripe-webhook.js";

export async function paidCreditFixture(payment) {
  const world = install();
  Object.assign(process.env, {
    VERCEL_ENV: "preview", CADENCE_CREDITS: "test", CADENCE_GATEWAY: "test",
    CADENCE_CREDITS_SECRET: randomBytes(32).toString("hex"),
    CADENCE_CREDITS_RELAY: "https://relay.test",
  });
  const mockedFetch = globalThis.fetch;
  let deliveries = 0;
  globalThis.fetch = async (url, init) => {
    if (url !== "https://relay.test/api/credits/payment") return mockedFetch(url, init);
    deliveries++;
    return payment(new Request(url, init));
  };
  const key = "CAD-AAAA-BBBB-CCCC-DDDD";
  const license = { customer: "cus_chat", plan: "monthly", status: "active",
    period_end: Math.floor(Date.now() / 1000) + 86400 };
  await billing.setLicense(key, license);
  const token = k => billing.tokenFor(k, license, license.period_end, license.plan, true);
  return {
    publicKey: world.publicKey.export({ type: "spki", format: "der" }).subarray(-32).toString("hex"),
    token: token(key), otherToken: token("CAD-EEEE-FFFF-GGGG-HHHH"),
    licenseId: billing.licenseId(key),
    async fund() {
      const result = await call(checkout, { method: "POST",
        body: { key, request_id: randomUUID(), kind: "topup", consent: true } });
      assert.equal(result.status, 200);
      const [session] = Object.values(world.stripe.sessions);
      const id = "pi_chat_fixture";
      Object.assign(session, { customer: license.customer, livemode: false, status: "complete", payment_intent: id });
      const paid = { id, customer: license.customer, livemode: false, metadata: session.metadata,
        object: "payment_intent", currency: "usd", amount_received: 1000, status: "succeeded" };
      for (let i = 0; i < 2; i++) {
        const response = await call(webhook, signedEvent("payment_intent.succeeded", paid));
        assert.equal(response.status, 200);
      }
      assert.ok(deliveries > 0);
    },
  };
}
