-- 관리자 전환은 UTC 자정(한국 시간 오전 9시)에 만료됩니다.
CREATE TABLE IF NOT EXISTS public.email_delivery_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  fallback_override_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);
-- 이전 버전의 SQL을 적용한 DB는 컬럼 이름만 바꿉니다.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'email_delivery_settings' AND column_name = 'ses_override_until'
  ) THEN
    ALTER TABLE public.email_delivery_settings RENAME COLUMN ses_override_until TO fallback_override_until;
  END IF;
END;
$$;
INSERT INTO public.email_delivery_settings (id) VALUES (true) ON CONFLICT (id) DO NOTHING;
ALTER TABLE public.email_delivery_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.email_delivery_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE ON public.email_delivery_settings TO service_role;

-- 같은 사용자의 같은 제품 업보트 이메일은 한 시간에 한 번만 시도합니다.
CREATE TABLE IF NOT EXISTS public.upvote_email_limits (
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  last_attempt_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_id, product_id)
);
ALTER TABLE public.upvote_email_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.upvote_email_limits FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.claim_upvote_email(p_actor_id uuid, p_product_id uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE claimed boolean;
BEGIN
  INSERT INTO public.upvote_email_limits (actor_id, product_id, last_attempt_at)
  VALUES (p_actor_id, p_product_id, now())
  ON CONFLICT (actor_id, product_id) DO UPDATE SET last_attempt_at = now()
  WHERE public.upvote_email_limits.last_attempt_at <= now() - interval '1 hour'
  RETURNING true INTO claimed;
  RETURN COALESCE(claimed, false);
END;
$$;
REVOKE ALL ON FUNCTION public.claim_upvote_email(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_upvote_email(uuid, uuid) TO service_role;
