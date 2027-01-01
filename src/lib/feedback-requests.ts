import type { SupabaseClient } from "@supabase/supabase-js";

export const FEEDBACK_REQUIRED_COUNT = 2;
export const FEEDBACK_WINDOW_DAYS = 30;
export const FEEDBACK_MIN_LENGTH = 20;
export const FEEDBACK_QUESTION_MAX_LENGTH = 150;

const PAGE_SIZE = 1000;
const ID_CHUNK_SIZE = 100;

export type FeedbackEvent = {
  user_id: string;
  product_id: string;
  content: string;
  product: { maker_id: string };
};

type RequestProduct = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  thumbnail_url: string | null;
  maker_id: string;
  launched_at: string;
  feedback_question: string;
};

// 사용자별로 조건을 채운 피드백을 남긴 "서로 다른 타인 제품" 수를 센다.
export function countQualifyingFeedback(events: readonly FeedbackEvent[]) {
  const products = new Map<string, Set<string>>();
  for (const { user_id, product_id, content, product } of events) {
    if (user_id === product.maker_id || content.trim().length < FEEDBACK_MIN_LENGTH) continue;
    const ids = products.get(user_id) ?? new Set<string>();
    products.set(user_id, ids.add(product_id));
  }
  return new Map([...products].map(([userId, ids]) => [userId, ids.size]));
}

// 메이커당 최신 런칭 1개만 남기고, 외부 피드백이 적은 제품을 앞에 둔다.
export function rankFeedbackRequests<T extends Pick<RequestProduct, "id" | "maker_id" | "launched_at">>(
  products: readonly T[],
  feedback: readonly { product_id: string; user_id: string }[],
) {
  const latest = new Map<string, T>();
  for (const product of products) {
    const current = latest.get(product.maker_id);
    if (!current || Date.parse(product.launched_at) > Date.parse(current.launched_at)) {
      latest.set(product.maker_id, product);
    }
  }

  return [...latest.values()]
    .map((product) => ({
      ...product,
      feedback_count: feedback.filter(
        (f) => f.product_id === product.id && f.user_id !== product.maker_id,
      ).length,
    }))
    .sort(
      (a, b) =>
        a.feedback_count - b.feedback_count ||
        Date.parse(b.launched_at) - Date.parse(a.launched_at) ||
        (a.id < b.id ? -1 : 1),
    );
}

async function fetchAllById<T extends { id: string }>(
  label: string,
  fetchPage: (afterId: string) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
) {
  const rows: T[] = [];
  let afterId = "00000000-0000-0000-0000-000000000000";

  while (true) {
    const { data, error } = await fetchPage(afterId);
    if (error) throw new Error(`Failed to load ${label}: ${error.message}`);
    const page = (data ?? []) as T[];
    if (page.length === 0) return rows;
    rows.push(...page);
    afterId = page[page.length - 1].id;
  }
}

function chunk<T>(items: readonly T[]) {
  return Array.from({ length: Math.ceil(items.length / ID_CHUNK_SIZE) }, (_, i) =>
    items.slice(i * ID_CHUNK_SIZE, (i + 1) * ID_CHUNK_SIZE),
  );
}

// 최근 기간의 리뷰와 최상위 댓글. userId를 주면 해당 사용자 것만 조회한다.
export async function getRecentFeedback(supabase: SupabaseClient, userId?: string) {
  const since = new Date(Date.now() - FEEDBACK_WINDOW_DAYS * 24 * 3_600_000).toISOString();
  const results = await Promise.all(
    (["comments", "reviews"] as const).map((table) =>
      fetchAllById<FeedbackEvent & { id: string }>(`recent ${table}`, (afterId) => {
        let query = supabase
          .from(table)
          .select("id, user_id, product_id, content, product:products!inner(maker_id)")
          .eq("product.source", "launch")
          .eq("product.status", "published")
          .gte("created_at", since)
          .gt("id", afterId);
        if (table === "comments") query = query.is("parent_id", null);
        if (userId) query = query.eq("user_id", userId);
        return query.order("id", { ascending: true }).limit(PAGE_SIZE);
      }),
    ),
  );
  return results.flat();
}

export type ListingStatus = {
  remainingFeedback: number;
  isPublished: boolean;
  newerProductName: string | null;
};

// 질문을 저장한 메이커에게 목록에 올라가기까지 남은 조건을 알려준다.
export async function getListingStatus(
  supabase: SupabaseClient,
  userId: string,
  productId: string,
): Promise<ListingStatus> {
  const [events, { data, error }] = await Promise.all([
    getRecentFeedback(supabase, userId),
    supabase
      .from("products")
      .select("id, name, status, maker_id, launched_at, feedback_question")
      .eq("maker_id", userId)
      .eq("source", "launch"),
  ]);
  if (error) throw new Error(`Failed to load my products: ${error.message}`);

  const products = data ?? [];
  const isPublished = products.some((p) => p.id === productId && p.status === "published");
  const [listed] = rankFeedbackRequests(
    products.filter((p) => p.status === "published" && p.feedback_question),
    [],
  );

  return {
    remainingFeedback: Math.max(0, FEEDBACK_REQUIRED_COUNT - (countQualifyingFeedback(events).get(userId) ?? 0)),
    isPublished,
    newerProductName: isPublished && listed && listed.id !== productId ? listed.name : null,
  };
}

export async function getFeedbackRequests(supabase: SupabaseClient) {
  const makerIds = [...countQualifyingFeedback(await getRecentFeedback(supabase))]
    .filter(([, count]) => count >= FEEDBACK_REQUIRED_COUNT)
    .map(([userId]) => userId);

  const products: RequestProduct[] = [];
  for (const ids of chunk(makerIds)) {
    products.push(
      ...(await fetchAllById<RequestProduct>("feedback request products", (afterId) =>
        supabase
          .from("products")
          .select("id, slug, name, tagline, thumbnail_url, maker_id, launched_at, feedback_question")
          .eq("source", "launch")
          .eq("status", "published")
          .not("feedback_question", "is", null)
          .in("maker_id", ids)
          .gt("id", afterId)
          .order("id", { ascending: true })
          .limit(PAGE_SIZE),
      )),
    );
  }

  const feedback: { id: string; product_id: string; user_id: string }[] = [];
  for (const ids of chunk(products.map((product) => product.id))) {
    for (const table of ["comments", "reviews"] as const) {
      feedback.push(
        ...(await fetchAllById<(typeof feedback)[number]>(`request ${table}`, (afterId) => {
          let query = supabase.from(table).select("id, product_id, user_id").in("product_id", ids).gt("id", afterId);
          if (table === "comments") query = query.is("parent_id", null);
          return query.order("id", { ascending: true }).limit(PAGE_SIZE);
        })),
      );
    }
  }

  return rankFeedbackRequests(products, feedback);
}
