import { createAdminClient } from "@/lib/supabase/admin";
import type { NotificationPreferences } from "@/lib/actions/settings";

export async function getEmailForPreference(
  userId: string,
  preference: keyof NotificationPreferences,
  defaultEnabled: boolean,
): Promise<string | null> {
  try {
    const admin = createAdminClient();
    const [userResult, settingsResult] = await Promise.all([
      admin.auth.admin.getUserById(userId),
      admin.from("notification_preferences").select(preference).eq("user_id", userId).maybeSingle(),
    ]);
    if (userResult.error || settingsResult.error) {
      console.error("[email] recipient lookup failed", {
        userError: userResult.error?.name,
        settingsError: settingsResult.error?.code,
      });
      return null;
    }
    const settings = settingsResult.data as Partial<NotificationPreferences> | null;
    if (!(settings?.[preference] ?? defaultEnabled)) return null;
    return userResult.data.user?.email ?? null;
  } catch (error) {
    console.error("[email] recipient lookup failed", { error: error instanceof Error ? error.name : "unknown_error" });
    return null;
  }
}
