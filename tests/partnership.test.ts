import assert from "node:assert/strict";
import test from "node:test";
import { isPartnershipActive, kstInputToIso, toSafeHttpUrl } from "../src/lib/partnership.ts";

const period = { starts_at: "2026-01-01T00:00:00.000Z", ends_at: "2026-02-01T00:00:00.000Z" };
const inside = Date.parse("2026-01-15T00:00:00.000Z");

test("isPartnershipActive requires enabled flag and a time inside the period", () => {
  assert.equal(isPartnershipActive({ ...period, is_enabled: true }, inside), true);
  assert.equal(isPartnershipActive({ ...period, is_enabled: false }, inside), false);
  assert.equal(isPartnershipActive({ ...period, is_enabled: true }, Date.parse("2025-12-31T23:59:59.000Z")), false);
  assert.equal(isPartnershipActive({ ...period, is_enabled: true }, Date.parse("2026-02-01T00:00:00.000Z")), false);
});

test("toSafeHttpUrl adds https to bare domains and rejects non-http schemes", () => {
  assert.equal(toSafeHttpUrl("example.com"), "https://example.com/");
  assert.equal(toSafeHttpUrl("javascript:alert(1)"), null);
});

test("kstInputToIso interprets datetime-local values as Korean time", () => {
  assert.equal(kstInputToIso("2026-03-01T09:00"), "2026-03-01T00:00:00.000Z");
  assert.equal(kstInputToIso("not-a-date"), null);
});
