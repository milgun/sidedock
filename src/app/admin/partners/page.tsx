import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import type { AdminProductPartnership, ProductPartnership } from "@/types";
import PartnersClient from "./PartnersClient";

const DAY_MS = 24 * 3_600_000;

async function loadPartnerships(supabase: Awaited<ReturnType<typeof createClient>>): Promise<AdminProductPartnership[]> {
  const { data } = await supabase
    .from("product_partnerships")
    .select("*, product:products(id, name, slug)")
    .order("updated_at", { ascending: false });

  const since = new Date(Date.now() - 30 * DAY_MS).toISOString();
  return Promise.all(
    ((data ?? []) as (ProductPartnership & { product: AdminProductPartnership["product"] })[]).map(async (row) => {
      const [total, recent] = await Promise.all([
        supabase.from("partner_link_clicks").select("id", { count: "exact", head: true }).eq("partnership_id", row.id),
        supabase
          .from("partner_link_clicks")
          .select("id", { count: "exact", head: true })
          .eq("partnership_id", row.id)
          .gte("created_at", since),
      ]);
      return { ...row, clicks_total: total.count ?? 0, clicks_30d: recent.count ?? 0 };
    })
  );
}

export default async function AdminPartnersPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("is_admin").eq("id", user.id).single();
  if (!profile?.is_admin) redirect("/");

  const partnerships = await loadPartnerships(supabase);

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-black text-slate-900 dark:text-slate-100">제휴</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          제품별로 추천 코드와 혜택을 등록하면, 노출 기간 동안 제품 상세에 제휴 혜택이 표시되고 사이트 방문 클릭이 집계됩니다.
        </p>
      </div>
      <PartnersClient partnerships={partnerships} />
    </div>
  );
}
