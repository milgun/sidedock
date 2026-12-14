"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { MANUAL_BADGE_KEYS, type BadgeKey } from "@/lib/badges";

/** 관리자: 사용자에게 수동 뱃지 부여 (권한 검사는 DB 함수 admin_grant_badge에서 수행) */
export async function grantBadge(userId: string, badgeKey: BadgeKey): Promise<{ error?: string }> {
  if (!MANUAL_BADGE_KEYS.includes(badgeKey)) return { error: "수동으로 부여할 수 없는 뱃지입니다." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_grant_badge", { p_user: userId, p_badge: badgeKey });
  if (error) return { error: error.message };

  revalidatePath("/admin/activity");
  return {};
}
