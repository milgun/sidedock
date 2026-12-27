import assert from "node:assert/strict";
import test from "node:test";
import { deliverEmail, isOverrideActive, nextUtcMidnight, parseSender, type DeliveryResult } from "../src/lib/emails/delivery-policy.ts";

const sent = (provider: "resend" | "brevo"): DeliveryResult => ({ ok: true, provider, id: "message-id" });
const failed = (error: string, statusCode: number | null = 429): DeliveryResult =>
  ({ ok: false, provider: "resend", error, statusCode });

test("successful Resend delivery does not use Brevo", async () => {
  const result = await deliverEmail("auto", true, {
    sendResend: async () => sent("resend"),
    sendBrevo: async () => { throw new Error("Brevo must not be called"); },
    wait: async () => { throw new Error("must not wait"); },
  });
  assert.deepEqual(result, sent("resend"));
});

test("uses Resend by default and Brevo only for confirmed quota errors", async () => {
  for (const error of ["daily_quota_exceeded", "monthly_quota_exceeded", "application_error", "validation_error"]) {
    let brevoCalls = 0;
    const result = await deliverEmail("auto", true, {
      sendResend: async () => failed(error),
      sendBrevo: async () => { brevoCalls++; return sent("brevo"); },
      wait: async () => {},
    });
    assert.equal(brevoCalls, error.endsWith("quota_exceeded") ? 1 : 0);
    assert.equal(result.provider, brevoCalls ? "brevo" : "resend");
  }
  const result = await deliverEmail("auto", false, {
    sendResend: async () => failed("daily_quota_exceeded"),
    sendBrevo: async () => { throw new Error("Brevo must not be called"); },
    wait: async () => {},
  });
  assert.deepEqual(result, failed("daily_quota_exceeded"));
});

test("does not switch providers when quota rejection is not confirmed by HTTP 429", async () => {
  for (const status of [500, null]) {
    const result = await deliverEmail("auto", true, {
      sendResend: async () => failed("daily_quota_exceeded", status),
      sendBrevo: async () => { throw new Error("Brevo must not be called"); },
      wait: async () => {},
    });
    assert.deepEqual(result, failed("daily_quota_exceeded", status));
  }
});

test("retries rate limit once and can fall back if that retry hits quota", async () => {
  let attempts = 0;
  let waits = 0;
  const result = await deliverEmail("auto", true, {
    sendResend: async () => failed(++attempts === 1 ? "rate_limit_exceeded" : "daily_quota_exceeded"),
    sendBrevo: async () => sent("brevo"),
    wait: async () => { waits++; },
  });
  assert.equal(attempts, 2);
  assert.equal(waits, 1);
  assert.equal(result.provider, "brevo");
});

test("does not switch to Brevo after repeated request throttling", async () => {
  let attempts = 0;
  const result = await deliverEmail("auto", true, {
    sendResend: async () => { attempts++; return failed("rate_limit_exceeded"); },
    sendBrevo: async () => { throw new Error("Brevo must not be called"); },
    wait: async () => {},
  });
  assert.equal(attempts, 2);
  assert.deepEqual(result, failed("rate_limit_exceeded"));
});

test("manual Brevo mode never calls Resend and fails closed without a key", async () => {
  const deps = {
    sendResend: async () => { throw new Error("Resend must not be called"); },
    sendBrevo: async () => sent("brevo"),
    wait: async () => {},
  };
  assert.equal((await deliverEmail("brevo", true, deps)).provider, "brevo");
  assert.deepEqual(await deliverEmail("brevo", false, deps), { ok: false, provider: "brevo", error: "brevo_not_configured" });
});

test("splits the Resend-style sender into Brevo name and email", () => {
  assert.deepEqual(parseSender("contact@sidedock.io"), { name: "Sidedock", email: "contact@sidedock.io" });
  assert.deepEqual(parseSender('"Side dock" <contact@sidedock.io>'), { name: "Side dock", email: "contact@sidedock.io" });
});

test("temporary override expires at the next UTC midnight", () => {
  assert.equal(nextUtcMidnight(new Date("2026-12-27T23:59:59Z")).toISOString(), "2026-12-28T00:00:00.000Z");
  assert.equal(nextUtcMidnight(new Date("2026-12-28T00:00:00Z")).toISOString(), "2026-12-29T00:00:00.000Z");
  assert.equal(isOverrideActive("2026-12-28T00:00:00.000Z", Date.parse("2026-12-27T23:59:59Z")), true);
  assert.equal(isOverrideActive("2026-12-28T00:00:00.000Z", Date.parse("2026-12-28T00:00:00Z")), false);
  assert.equal(isOverrideActive(null, Date.parse("2026-12-28T00:00:00Z")), false);
});
