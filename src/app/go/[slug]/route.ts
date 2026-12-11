import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  PARTNER_REF_COOKIE,
  PARTNER_REF_MAX_AGE_SECONDS,
  isPartnershipActive,
  isUuid,
  toSafeHttpUrl,
} from "@/lib/partnership";

// 제품 사이트로 보내면서 활성 제휴의 클릭을 기록한다. 제휴가 없거나 기간이 지났으면 기록 없이 이동한다.
export async function GET(request: NextRequest, props: { params: Promise<{ slug: string }> }) {
  const { slug: rawSlug } = await props.params;
  const slug = decodeURIComponent(rawSlug);
  const admin = createAdminClient();

  const { data: product } = await admin
    .from("products")
    .select("id, slug, url, status")
    .eq(isUuid(slug) ? "id" : "slug", slug)
    .maybeSingle();

  const target = product?.url ? toSafeHttpUrl(product.url as string) : null;
  if (!product || product.status !== "published" || !target) {
    return NextResponse.redirect(new URL(`/products/${encodeURIComponent(slug)}`, request.url));
  }

  const { data: partnership } = await admin
    .from("product_partnerships")
    .select("id, referral_code, destination_url, starts_at, ends_at, is_enabled")
    .eq("product_id", product.id as string)
    .maybeSingle();

  if (!partnership || !isPartnershipActive(partnership)) {
    return NextResponse.redirect(target);
  }

  // 제휴 기간에는 제휴사가 지정한 주소(추천 코드·UTM 포함)로 보내고, 주소가 없거나 잘못되면 제품 URL로 보낸다.
  const partnerTarget = partnership.destination_url ? toSafeHttpUrl(partnership.destination_url as string) : null;
  const redirectTarget = partnerTarget ?? target;

  // 클릭 로그 실패가 이동을 막지 않도록 결과는 무시한다.
  await admin.from("partner_link_clicks").insert({ partnership_id: partnership.id as string });

  const response = NextResponse.redirect(redirectTarget);
  // 첫 유입 추천만 유지한다 (이미 쿠키가 있으면 덮어쓰지 않음).
  if (partnership.referral_code && !request.cookies.has(PARTNER_REF_COOKIE)) {
    response.cookies.set(PARTNER_REF_COOKIE, partnership.referral_code as string, {
      path: "/",
      maxAge: PARTNER_REF_MAX_AGE_SECONDS,
      sameSite: "lax",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
    });
  }
  return response;
}
