import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import ActivityClient, { type ActivityRow } from "./ActivityClient";

export default async function ActivityPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("is_admin").eq("id", user.id).single();
  if (!profile?.is_admin) redirect("/");

  const { data: scores, error } = await supabase
    .from("activity_user_scores")
    .select("user_id, total_points, points_30d, reviews_30d, comments_30d, devlog_posts_30d, devlog_comments_30d")
    .order("points_30d", { ascending: false })
    .limit(50);
  if (error) throw new Error(`Failed to load activity scores: ${error.message}`);

  const userIds = (scores ?? []).map((s) => s.user_id);
  const [profilesRes, badgesRes] = userIds.length
    ? await Promise.all([
        supabase.from("profiles").select("id, username, display_name").in("id", userIds),
        supabase.from("user_badges").select("user_id, badge_key").in("user_id", userIds),
      ])
    : [{ data: [] }, { data: [] }];

  const profileById = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));
  const badgesByUser = new Map<string, string[]>();
  for (const b of badgesRes.data ?? []) {
    badgesByUser.set(b.user_id, [...(badgesByUser.get(b.user_id) ?? []), b.badge_key]);
  }

  const rows: ActivityRow[] = (scores ?? []).map((s) => {
    const p = profileById.get(s.user_id);
    return {
      userId: s.user_id,
      username: p?.username ?? null,
      displayName: p?.display_name ?? null,
      totalPoints: s.total_points,
      points30d: s.points_30d,
      reviews30d: s.reviews_30d,
      comments30d: s.comments_30d,
      devlogPosts30d: s.devlog_posts_30d,
      devlogComments30d: s.devlog_comments_30d,
      badgeKeys: badgesByUser.get(s.user_id) ?? [],
    };
  });

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-black text-slate-900 dark:text-slate-100">활동 점수</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          최근 30일 점수 기준 상위 50명입니다. 점수는 관리자에게만 보이며, 사용자에게는 뱃지만 공개됩니다.
        </p>
      </div>
      <ActivityClient rows={rows} />
    </div>
  );
}
