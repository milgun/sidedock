"use server";

import { revalidatePath } from "@/lib/cache";
import { isBrevoConfigured, sendViaBrevo } from "@/lib/emails/delivery";
import { nextUtcMidnight } from "@/lib/emails/delivery-policy";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

async function getAdmin() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;
  const { data: profile, error: profileError } = await supabase
    .from("profiles").select("is_admin").eq("id", user.id).single();
  if (profileError || !profile?.is_admin) return null;
  return user;
}

export async function setEmailDeliveryMode(mode: "auto" | "brevo"): Promise<{ error?: string }> {
  const user = await getAdmin();
  if (!user) return { error: "관리자 권한이 필요합니다." };
  if (mode !== "auto" && mode !== "brevo") return { error: "올바른 발송 모드를 선택해주세요." };
  if (mode === "brevo" && !isBrevoConfigured()) {
    return { error: "BREVO_API_KEY 환경변수를 설정해주세요." };
  }
  const { error } = await createAdminClient()
    .from("email_delivery_settings")
    .update({
      fallback_override_until: mode === "brevo" ? nextUtcMidnight(new Date()).toISOString() : null,
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", true)
    .select("id")
    .single();
  if (error) {
    console.error("[email] mode update failed", { code: error.code });
    return { error: "발송 모드를 저장하지 못했습니다. DB 마이그레이션과 서버 로그를 확인해주세요." };
  }
  revalidatePath("/admin/email");
  return {};
}

export async function sendBrevoTestEmail(): Promise<{ error?: string }> {
  const user = await getAdmin();
  if (!user) return { error: "관리자 권한이 필요합니다." };
  if (!user.email) return { error: "관리자 계정에 이메일 주소가 없습니다." };
  const result = await sendViaBrevo({
    to: user.email,
    subject: "Sidedock Brevo 발송 테스트",
    html: "<p>Sidedock의 Brevo 테스트 메일입니다.</p>",
  });
  if (!result.ok) {
    console.error("[email] Brevo test failed", { error: result.error, statusCode: result.statusCode });
    return { error: `Brevo 요청 실패: ${result.error}. Brevo 설정과 서버 로그를 확인해주세요.` };
  }
  console.info("[email] Brevo test accepted", { messageId: result.id });
  return {};
}
