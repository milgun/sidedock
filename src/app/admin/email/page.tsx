import { redirect } from "next/navigation";
import { isBrevoConfigured } from "@/lib/emails/delivery";
import { isOverrideActive } from "@/lib/emails/delivery-policy";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import EmailClient from "./EmailClient";

export default async function AdminEmailPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("is_admin").eq("id", user.id).single();
  if (!profile?.is_admin) redirect("/");

  const { data, error } = await createAdminClient()
    .from("email_delivery_settings")
    .select("fallback_override_until")
    .eq("id", true)
    .single();
  if (error) {
    console.error("[email] settings lookup failed", { code: error.code });
    return <p className="text-sm text-red-600">설정을 불러오지 못했습니다. DB 마이그레이션과 서버 로그를 확인해주세요.</p>;
  }
  const overrideUntil: string | null = data.fallback_override_until;
  const hasOverride = isOverrideActive(overrideUntil);
  return <EmailClient configured={isBrevoConfigured()} hasOverride={hasOverride} overrideUntil={overrideUntil} />;
}
