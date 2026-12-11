"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "@/lib/cache";
import { kstInputToIso, toSafeHttpUrl } from "@/lib/partnership";

export type PartnershipInput = {
  productId: string;
  partner_name: string;
  referral_code: string;
  benefit_text: string;
  destination_url: string;
  // 한국시간 기준 "YYYY-MM-DDTHH:mm" (datetime-local 값)
  starts_at: string;
  ends_at: string;
  is_enabled: boolean;
};

export type ProductSearchResult = { id: string; name: string; slug: string | null };

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { supabase, error: "로그인이 필요합니다." };

  const { data: profile } = await supabase.from("profiles").select("is_admin").eq("id", user.id).single();
  if (!profile?.is_admin) return { supabase, error: "관리자 권한이 필요합니다." };
  return { supabase, error: null };
}

function refresh() {
  revalidatePath("/admin/partners");
  revalidatePath("/products", "layout");
}

export async function searchProductsForPartnership(query: string): Promise<{ products: ProductSearchResult[]; error?: string }> {
  const { supabase, error: authError } = await requireAdmin();
  if (authError) return { products: [], error: authError };

  // PostgREST 필터 문법을 깨뜨릴 수 있는 문자는 제거한다.
  const keyword = query.trim().replace(/[,()%_*\\]/g, "");
  if (!keyword) return { products: [] };

  const { data, error } = await supabase
    .from("products")
    .select("id, name, slug")
    .ilike("name", `%${keyword}%`)
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) return { products: [], error: error.message };
  return { products: (data ?? []) as ProductSearchResult[] };
}

export async function savePartnership(input: PartnershipInput): Promise<{ error?: string }> {
  const { supabase, error: authError } = await requireAdmin();
  if (authError) return { error: authError };

  const partnerName = input.partner_name.trim();
  const referralCode = input.referral_code.trim();
  const benefitText = input.benefit_text.trim();
  if (!input.productId) return { error: "제품을 선택해주세요." };
  if (!partnerName) return { error: "제휴사 이름을 입력해주세요." };
  if (partnerName.length > 40) return { error: "제휴사 이름은 40자 이하여야 합니다." };
  if (referralCode.length > 40) return { error: "추천 코드는 40자 이하여야 합니다." };
  if (benefitText.length > 200) return { error: "혜택 문구는 200자 이하여야 합니다." };

  const destinationInput = input.destination_url.trim();
  const destinationUrl = destinationInput ? toSafeHttpUrl(destinationInput) : null;
  if (destinationInput && !destinationUrl) return { error: "이동 주소는 http(s) 주소여야 합니다." };

  const startsAt = kstInputToIso(input.starts_at);
  const endsAt = kstInputToIso(input.ends_at);
  if (!startsAt || !endsAt) return { error: "노출 기간을 입력해주세요." };
  if (new Date(endsAt) <= new Date(startsAt)) return { error: "종료 시각은 시작 시각보다 늦어야 합니다." };

  const { error } = await supabase.from("product_partnerships").upsert(
    {
      product_id: input.productId,
      partner_name: partnerName,
      referral_code: referralCode || null,
      benefit_text: benefitText || null,
      destination_url: destinationUrl,
      starts_at: startsAt,
      ends_at: endsAt,
      is_enabled: input.is_enabled,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "product_id" }
  );
  if (error) return { error: error.message };

  refresh();
  return {};
}

export async function setPartnershipEnabled(id: string, isEnabled: boolean): Promise<{ error?: string }> {
  const { supabase, error: authError } = await requireAdmin();
  if (authError) return { error: authError };

  const { error } = await supabase
    .from("product_partnerships")
    .update({ is_enabled: isEnabled, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { error: error.message };

  refresh();
  return {};
}

export async function deletePartnership(id: string): Promise<{ error?: string }> {
  const { supabase, error: authError } = await requireAdmin();
  if (authError) return { error: authError };

  const { error } = await supabase.from("product_partnerships").delete().eq("id", id);
  if (error) return { error: error.message };

  refresh();
  return {};
}
