import type { SupabaseClient } from "@supabase/supabase-js";

const ACTIVITY_PAGE_SIZE = 1000;

export async function getWeeklyLaunchActivity(
  supabase: SupabaseClient,
  table: "upvotes" | "comments" | "reviews",
  since: string,
  until: string,
) {
  const events: { product_id: string }[] = [];
  let lastId: string | null = null;

  while (true) {
    let query = supabase
      .from(table)
      .select("id, product_id, product:products!inner(id)")
      .eq("product.source", "launch")
      .eq("product.status", "published")
      .gte("created_at", since)
      .lte("created_at", until)
      .order("id", { ascending: true })
      .limit(ACTIVITY_PAGE_SIZE);
    if (lastId) query = query.gt("id", lastId);

    const { data, error } = await query;
    if (error) throw new Error(`Failed to load weekly ${table}: ${error.message}`);
    if (!data) throw new Error(`Failed to load weekly ${table}: no data was returned`);
    if (data.length === 0) break;

    events.push(...data);
    lastId = data[data.length - 1].id;
  }

  return events;
}

export function weeklyActivityWindow(now: Date) {
  return {
    since: new Date(now.getTime() - 7 * 24 * 3_600_000).toISOString(),
    until: now.toISOString(),
  };
}

export function rankWeeklyLaunches(events: readonly { product_id: string }[]) {
  const counts = new Map<string, number>();
  for (const { product_id } of events) {
    counts.set(product_id, (counts.get(product_id) ?? 0) + 1);
  }

  return [...counts].map(([productId, count]) => ({ productId, count }))
    .sort((a, b) => b.count - a.count || (a.productId < b.productId ? -1 : 1));
}
