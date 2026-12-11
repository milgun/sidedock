import { createClient, getUser } from "@/lib/supabase/server";
import type { ProductWithMaker } from "@/types";
import HotProductsClient from "@/components/hot/HotProductsClient";
import { getHotProducts, getActivePartneredProductIds } from "@/lib/public-data";

export const metadata = {
  title: "지금 인기 있는 AI 툴·SaaS·사이드 프로젝트",
  description:
    "Sidedock에서 가장 많은 추천을 받은 AI 툴, SaaS, 사이드 프로젝트를 카테고리별로 둘러보세요.",
  alternates: { canonical: "/hot" },
};

export default async function HotProductsPage(props: {
  searchParams: Promise<{ category?: string }>;
}) {
  const { category = "" } = await props.searchParams;
  const user = await getUser();

  const [rawProducts, { data: upvotes }, partnerIds] = await Promise.all([
    getHotProducts(category),
    user
      ? (await createClient()).from("upvotes").select("product_id").eq("user_id", user.id)
      : Promise.resolve({ data: [] as { product_id: string }[] }),
    getActivePartneredProductIds(),
  ]);

  const upvotedIds = new Set<string>(
    (upvotes ?? []).map((u: { product_id: string }) => u.product_id),
  );
  const partnerSet = new Set<string>(partnerIds);

  type RawProduct = Record<string, unknown>;
  const initialProducts = (rawProducts ?? []).map(
    (p) =>
      ({
        ...p,
        has_upvoted: upvotedIds.has((p as RawProduct).id as string),
        is_partner: partnerSet.has((p as RawProduct).id as string),
      }) as unknown as ProductWithMaker,
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="mb-8">
        <h1 className="text-2xl font-black text-slate-900 dark:text-slate-100">🔥 Hot Products</h1>
        <p className="mt-1 text-slate-500 dark:text-slate-400">
          가장 유용하고 인기 있는 제품들을 만나보세요.
        </p>
      </div>

      <HotProductsClient
        initialCategory={category}
        initialProducts={initialProducts}
        userId={user?.id ?? null}
      />
    </div>
  );
}

