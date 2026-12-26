import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { getWeeklyLaunchActivity, rankWeeklyLaunches, weeklyActivityWindow } from "../src/lib/weekly-launch-ranking.ts";

test("ranks launches by combined activity with deterministic ties", () => {
  const events = [
    { product_id: "b" },
    { product_id: "a" },
    { product_id: "c" },
    { product_id: "b" },
    { product_id: "a" },
    { product_id: "c" },
    { product_id: "c" },
  ];

  assert.deepEqual(rankWeeklyLaunches(events), [
    { productId: "c", count: 3 },
    { productId: "a", count: 2 },
    { productId: "b", count: 2 },
  ]);
  assert.deepEqual(rankWeeklyLaunches([]), []);
});

test("loads all recent published launch activity across pages and activity types", async () => {
  const { since, until } = weeklyActivityWindow(new Date("2026-12-27T00:00:00.000Z"));
  assert.equal(since, "2026-12-20T00:00:00.000Z");
  assert.equal(until, "2026-12-27T00:00:00.000Z");
  const rows = [
    ...Array.from({ length: 1001 }, (_, index) => ({
      id: String(index).padStart(4, "0"), product_id: "a", created_at: since,
      source: "launch", status: "published",
    })),
    { id: "1001", product_id: "old", created_at: "2026-12-19T23:59:59.999Z", source: "launch", status: "published" },
    { id: "1002", product_id: "future", created_at: "2026-12-27T00:00:00.001Z", source: "launch", status: "published" },
    { id: "1003", product_id: "draft", created_at: until, source: "launch", status: "draft" },
    { id: "1004", product_id: "curated", created_at: until, source: "curated", status: "published" },
  ];
  const calls: string[] = [];
  const client = createClient("https://example.test", "test-key", {
    global: {
      fetch: async (input) => {
        const url = new URL(String(input));
        calls.push(url.pathname);
        assert.equal(url.searchParams.get("product.source"), "eq.launch");
        assert.equal(url.searchParams.get("product.status"), "eq.published");
        assert.deepEqual(url.searchParams.getAll("created_at"), [`gte.${since}`, `lte.${until}`]);
        const after = url.searchParams.get("id")?.slice(3);
        const selected = rows.filter((row) =>
          row.created_at >= since && row.created_at <= until &&
          row.source === "launch" && row.status === "published" && (!after || row.id > after),
        ).slice(0, 1000);
        return new Response(JSON.stringify(selected), { headers: { "Content-Type": "application/json" } });
      },
    },
  });

  const activity = await Promise.all(
    (["upvotes", "comments", "reviews"] as const).map((table) =>
      getWeeklyLaunchActivity(client, table, since, until),
    ),
  );
  assert.deepEqual(rankWeeklyLaunches(activity.flat()), [{ productId: "a", count: 3003 }]);
  assert.equal(calls.length, 9);
  for (const table of ["upvotes", "comments", "reviews"]) {
    assert.equal(calls.filter((path) => path.endsWith(`/${table}`)).length, 3);
  }
});
