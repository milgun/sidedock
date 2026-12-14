-- 활동 점수 & 뱃지
-- 점수는 관리자 전용 참고 지표이며, 사용자에게는 뱃지만 공개합니다.
-- 리뷰/댓글/Dev Log 작성에는 횟수 제한을 두지 않습니다.
-- 점수: 리뷰 3, 댓글 1, Dev Log 5, Dev Log 댓글 1

-- ── 1. 활동 원장 ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.activity_events (
  id         uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id    uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  kind       text NOT NULL CHECK (kind IN ('review', 'comment', 'devlog_post', 'devlog_comment')),
  ref_id     uuid NOT NULL,
  points     integer NOT NULL CHECK (points >= 0),
  created_at timestamptz DEFAULT now() NOT NULL,
  UNIQUE(kind, ref_id)
);
CREATE INDEX IF NOT EXISTS activity_events_user_idx    ON public.activity_events(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS activity_events_created_idx ON public.activity_events(created_at DESC);

ALTER TABLE public.activity_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "activity_events_admin_select" ON public.activity_events;
CREATE POLICY "activity_events_admin_select" ON public.activity_events
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true));

-- ── 2. 뱃지 ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.user_badges (
  user_id   uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  badge_key text NOT NULL,
  earned_at timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY (user_id, badge_key)
);

ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "user_badges_public_select" ON public.user_badges;
CREATE POLICY "user_badges_public_select" ON public.user_badges FOR SELECT USING (true);

-- 뱃지 부여 (획득 시 알림은 한 번만). 이미 있으면 아무 일도 하지 않습니다.
CREATE OR REPLACE FUNCTION public.grant_badge(p_user uuid, p_badge text, p_notify boolean)
RETURNS void AS $$
BEGIN
  INSERT INTO public.user_badges (user_id, badge_key) VALUES (p_user, p_badge)
  ON CONFLICT DO NOTHING;

  IF FOUND AND p_notify THEN
    INSERT INTO public.notifications (user_id, type, payload)
    VALUES (p_user, 'badge_earned', jsonb_build_object('badge_key', p_badge));
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 이전 버전의 뱃지 키 정리 (이미 적용된 DB에서도 재실행 가능)
-- 야근의 신은 새 기준(왕/황제/신 단계)으로 다시 판정해 발급하기 위해 기존 행을 지웁니다.
DELETE FROM public.user_badges WHERE badge_key IN ('active_participant', 'participant_2');

-- 활동 원장을 기준으로 자동 뱃지 판정
-- 종류별 단계: 리뷰 1/5/10, 댓글(Dev Log 댓글 포함) 1/10/50, Dev Log 1/5/10
-- 종합 단계: 종류 중 하나라도 기준을 넘으면 획득
CREATE OR REPLACE FUNCTION public.refresh_activity_badges(p_user uuid, p_notify boolean)
RETURNS void AS $$
DECLARE
  v_review  integer;
  v_comment integer;
  v_devlog  integer;
BEGIN
  SELECT
    count(*) FILTER (WHERE kind = 'review'),
    count(*) FILTER (WHERE kind IN ('comment', 'devlog_comment')),
    count(*) FILTER (WHERE kind = 'devlog_post')
  INTO v_review, v_comment, v_devlog
  FROM public.activity_events
  WHERE user_id = p_user;

  IF v_review >= 1  THEN PERFORM public.grant_badge(p_user, 'first_review', p_notify); END IF;
  IF v_review >= 5  THEN PERFORM public.grant_badge(p_user, 'review_5', p_notify); END IF;
  IF v_review >= 10 THEN PERFORM public.grant_badge(p_user, 'review_10', p_notify); END IF;

  IF v_comment >= 1  THEN PERFORM public.grant_badge(p_user, 'first_comment', p_notify); END IF;
  IF v_comment >= 10 THEN PERFORM public.grant_badge(p_user, 'comment_10', p_notify); END IF;
  IF v_comment >= 50 THEN PERFORM public.grant_badge(p_user, 'comment_50', p_notify); END IF;

  IF v_devlog >= 1  THEN PERFORM public.grant_badge(p_user, 'first_devlog', p_notify); END IF;
  IF v_devlog >= 5  THEN PERFORM public.grant_badge(p_user, 'devlog_5', p_notify); END IF;
  IF v_devlog >= 10 THEN PERFORM public.grant_badge(p_user, 'devlog_10', p_notify); END IF;

  -- 이번 주를 포함한 최근 4주 각각에 Dev Log가 하나 이상 있어야 함
  IF (
    SELECT count(DISTINCT date_trunc('week', created_at))
    FROM public.activity_events
    WHERE user_id = p_user AND kind = 'devlog_post'
      AND created_at >= date_trunc('week', now()) - interval '3 weeks'
  ) = 4 THEN
    PERFORM public.grant_badge(p_user, 'devlog_streak_4w', p_notify);
  END IF;

  -- 종합 단계 (종류 중 하나라도 기준 달성)
  IF v_comment >= 10 OR v_devlog >= 5 OR v_review >= 5 THEN
    PERFORM public.grant_badge(p_user, 'participant_1', p_notify);
  END IF;
  IF v_comment >= 25 OR v_devlog >= 10 OR v_review >= 10 THEN
    PERFORM public.grant_badge(p_user, 'participant_king', p_notify);
  END IF;
  IF v_comment >= 50 OR v_devlog >= 20 OR v_review >= 20 THEN
    PERFORM public.grant_badge(p_user, 'participant_emperor', p_notify);
  END IF;
  IF v_comment >= 100 OR v_devlog >= 50 OR v_review >= 50 THEN
    PERFORM public.grant_badge(p_user, 'participant_god', p_notify);
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 관리자 수동 뱃지 부여 (오늘의 발견 선정 등)
CREATE OR REPLACE FUNCTION public.admin_grant_badge(p_user uuid, p_badge text)
RETURNS void AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true) THEN
    RAISE EXCEPTION 'admin only' USING ERRCODE = '42501';
  END IF;
  IF p_badge NOT IN ('discovery_pick', 'contributor') THEN
    RAISE EXCEPTION 'badge % cannot be granted manually', p_badge USING ERRCODE = '22023';
  END IF;
  PERFORM public.grant_badge(p_user, p_badge, true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ── 3. 원장 기록 트리거 ────────────────────────────────────────
-- TG_ARGV[0] = kind, TG_ARGV[1] = points
CREATE OR REPLACE FUNCTION public.activity_event_insert() RETURNS trigger AS $$
DECLARE
  v_user uuid := COALESCE(to_jsonb(NEW)->>'user_id', to_jsonb(NEW)->>'author_id')::uuid;
BEGIN
  INSERT INTO public.activity_events (user_id, kind, ref_id, points)
  VALUES (v_user, TG_ARGV[0], NEW.id, TG_ARGV[1]::integer)
  ON CONFLICT (kind, ref_id) DO NOTHING;

  PERFORM public.refresh_activity_badges(v_user, true);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.activity_event_delete() RETURNS trigger AS $$
BEGIN
  DELETE FROM public.activity_events WHERE kind = TG_ARGV[0] AND ref_id = OLD.id;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_review_activity_insert ON public.reviews;
CREATE TRIGGER on_review_activity_insert AFTER INSERT ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.activity_event_insert('review', '3');
DROP TRIGGER IF EXISTS on_review_activity_delete ON public.reviews;
CREATE TRIGGER on_review_activity_delete AFTER DELETE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.activity_event_delete('review');

DROP TRIGGER IF EXISTS on_comment_activity_insert ON public.comments;
CREATE TRIGGER on_comment_activity_insert AFTER INSERT ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.activity_event_insert('comment', '1');
DROP TRIGGER IF EXISTS on_comment_activity_delete ON public.comments;
CREATE TRIGGER on_comment_activity_delete AFTER DELETE ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.activity_event_delete('comment');

DROP TRIGGER IF EXISTS on_devlog_post_activity_insert ON public.devlog_posts;
CREATE TRIGGER on_devlog_post_activity_insert AFTER INSERT ON public.devlog_posts
  FOR EACH ROW EXECUTE FUNCTION public.activity_event_insert('devlog_post', '5');
DROP TRIGGER IF EXISTS on_devlog_post_activity_delete ON public.devlog_posts;
CREATE TRIGGER on_devlog_post_activity_delete AFTER DELETE ON public.devlog_posts
  FOR EACH ROW EXECUTE FUNCTION public.activity_event_delete('devlog_post');

DROP TRIGGER IF EXISTS on_devlog_comment_activity_insert ON public.devlog_comments;
CREATE TRIGGER on_devlog_comment_activity_insert AFTER INSERT ON public.devlog_comments
  FOR EACH ROW EXECUTE FUNCTION public.activity_event_insert('devlog_comment', '1');
DROP TRIGGER IF EXISTS on_devlog_comment_activity_delete ON public.devlog_comments;
CREATE TRIGGER on_devlog_comment_activity_delete AFTER DELETE ON public.devlog_comments
  FOR EACH ROW EXECUTE FUNCTION public.activity_event_delete('devlog_comment');

-- ── 4. 관리자용 점수 집계 (security_invoker: 관리자만 행 조회 가능) ──
CREATE OR REPLACE VIEW public.activity_user_scores WITH (security_invoker = true) AS
SELECT
  user_id,
  COALESCE(SUM(points), 0)::integer AS total_points,
  COALESCE(SUM(points) FILTER (WHERE created_at >= now() - interval '30 days'), 0)::integer AS points_30d,
  COUNT(*) FILTER (WHERE kind = 'review'         AND created_at >= now() - interval '30 days')::integer AS reviews_30d,
  COUNT(*) FILTER (WHERE kind = 'comment'        AND created_at >= now() - interval '30 days')::integer AS comments_30d,
  COUNT(*) FILTER (WHERE kind = 'devlog_post'    AND created_at >= now() - interval '30 days')::integer AS devlog_posts_30d,
  COUNT(*) FILTER (WHERE kind = 'devlog_comment' AND created_at >= now() - interval '30 days')::integer AS devlog_comments_30d
FROM public.activity_events
GROUP BY user_id;

-- ── 5. 기존 데이터 백필 (알림 없이 뱃지만 부여) ───────────────────
INSERT INTO public.activity_events (user_id, kind, ref_id, points, created_at)
SELECT user_id, 'review', id, 3, created_at FROM public.reviews
UNION ALL
SELECT user_id, 'comment', id, 1, created_at FROM public.comments
UNION ALL
SELECT author_id, 'devlog_post', id, 5, created_at FROM public.devlog_posts
UNION ALL
SELECT author_id, 'devlog_comment', id, 1, created_at FROM public.devlog_comments
ON CONFLICT (kind, ref_id) DO NOTHING;

DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT DISTINCT user_id FROM public.activity_events LOOP
    PERFORM public.refresh_activity_badges(r.user_id, false);
  END LOOP;
END $$;

-- 내부 함수는 클라이언트에서 직접 호출하지 못하도록 제한 (트리거 실행에는 영향 없음)
REVOKE EXECUTE ON FUNCTION public.grant_badge(uuid, text, boolean) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.refresh_activity_badges(uuid, boolean) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.activity_event_insert() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.activity_event_delete() FROM PUBLIC, anon, authenticated;
