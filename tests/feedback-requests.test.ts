import assert from "node:assert/strict";
import test from "node:test";
import { countQualifyingFeedback, rankFeedbackRequests } from "../src/lib/feedback-requests.ts";

const long = "가".repeat(20);
const event = (user_id: string, product_id: string, content = long, maker_id = "other") => ({
  user_id,
  product_id,
  content,
  product: { maker_id },
});

test("counts distinct products of others with long enough feedback", () => {
  const counts = countQualifyingFeedback([
    event("u", "p1"),
    event("u", "p1"),
    event("u", "p2", "가".repeat(19)),
    event("u", "p3", `  ${"가".repeat(19)}  `),
    event("u", "mine", long, "u"),
  ]);
  assert.equal(counts.get("u"), 1);
});

test("lists one latest product per maker, least feedback first", () => {
  const product = (id: string, maker_id: string, day: number) => ({
    id,
    maker_id,
    launched_at: `2026-01-0${day}T00:00:00Z`,
  });
  const ranked = rankFeedbackRequests(
    [product("old", "a", 1), product("new", "a", 3), product("b1", "b", 2), product("c1", "c", 1)],
    [
      { product_id: "new", user_id: "x" },
      { product_id: "b1", user_id: "b" },
    ],
  );
  assert.deepEqual(
    ranked.map((p) => [p.id, p.feedback_count]),
    [["b1", 0], ["c1", 0], ["new", 1]],
  );
});
