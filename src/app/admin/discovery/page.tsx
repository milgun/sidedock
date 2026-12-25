import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { discoveryNamePattern } from "@/lib/discovery-search";
import DiscoveryClient, { type DiscoveryProduct } from "./DiscoveryClient";

type Scope = "recent" | "all";
const PAGE_SIZE = 50;

export default async function DiscoveryPage(props: { searchParams: Promise<{ scope?: string; q?: string; page?: string }> }) {
  const { scope: rawScope, q: rawQuery, page: rawPage } = await props.searchParams;
  const scope: Scope = rawScope === "all" ? "all" : "recent";
  const search = typeof rawQuery === "string" ? rawQuery.trim().slice(0, 100) : "";
  const requestedPage = Number(rawPage);
  const page = scope === "all" && Number.isSafeInteger(requestedPage) && requestedPage > 0 && Number.isSafeInteger(requestedPage * PAGE_SIZE)
    ? requestedPage : 1;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("is_admin").eq("id", user.id).single();
  if (!profile?.is_admin) redirect("/");

  let query = supabase
    .from("products")
    .select("id, slug, name, tagline, thumbnail_url, created_at, is_discovery_pick, maker:profiles(id, username, display_name, avatar_url)", { count: "exact" })
    .eq("source", "launch")
    .eq("status", "published")
    .order("is_discovery_pick", { ascending: false })
    .order("launched_at", { ascending: false })
    .order("id", { ascending: true });

  if (search) query = query.regexIMatch("name", discoveryNamePattern(search));
  query = scope === "recent" ? query.limit(20) : query.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  const { data, error, count } = await query;
  if (error) throw new Error(`Failed to load discovery products: ${error.message}`);

  const { data: selected, error: selectedError } = await supabase
    .from("products")
    .select("id, slug, name, tagline, thumbnail_url, created_at, is_discovery_pick, maker:profiles(id, username, display_name, avatar_url)")
    .eq("source", "launch")
    .eq("status", "published")
    .eq("is_discovery_pick", true)
    .limit(1)
    .maybeSingle();
  if (selectedError) throw new Error(`Failed to load selected discovery product: ${selectedError.message}`);

  const productIds = [...new Set([...(data ?? []).map((product) => product.id), ...(selected ? [selected.id] : [])])];
  const copies = productIds.length
    ? await supabase.from("product_discovery_copy").select("product_id, curiosity_text").in("product_id", productIds)
    : { data: [], error: null };
  if (copies.error) throw new Error(`Failed to load discovery copy: ${copies.error.message}`);
  const copyByProduct = new Map((copies.data ?? []).map((copy) => [copy.product_id, copy.curiosity_text]));
  const products = (data ?? []).map((product) => ({
    ...product,
    curiosity_text: copyByProduct.get(product.id) ?? null,
  }));
  const selectedProduct = selected ? { ...selected, curiosity_text: copyByProduct.get(selected.id) ?? null } : null;

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-black text-slate-900 dark:text-slate-100">오늘의 발견</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">공개된 Launches 중 하나를 홈에서 소개합니다.</p>
      </div>
      <DiscoveryClient
        key={`${scope}:${search}:${page}`}
        products={products as unknown as DiscoveryProduct[]}
        selectedProduct={selectedProduct as unknown as DiscoveryProduct | null}
        scope={scope}
        search={search}
        page={page}
        total={count ?? 0}
        pageSize={PAGE_SIZE}
      />
    </div>
  );
}