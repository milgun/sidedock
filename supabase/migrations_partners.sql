-- 제품별 제휴(추천 코드·혜택) 설정. 제품당 1건이며 노출 기간 동안만 제품 상세에 제휴 혜택이 표시됩니다.
CREATE TABLE IF NOT EXISTS public.product_partnerships (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id uuid NOT NULL UNIQUE REFERENCES public.products(id) ON DELETE CASCADE,
  partner_name text NOT NULL,
  referral_code text,
  benefit_text text,
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz NOT NULL,
  is_enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at)
);

-- 제휴 링크 클릭 로그 (/go/[slug] 경유 시 기록). 개인 식별 정보는 저장하지 않습니다.
CREATE TABLE IF NOT EXISTS public.partner_link_clicks (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  partnership_id uuid NOT NULL REFERENCES public.product_partnerships(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS partner_link_clicks_partnership_idx
  ON public.partner_link_clicks(partnership_id, created_at DESC);

ALTER TABLE public.product_partnerships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_link_clicks ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'product_partnerships' AND policyname = 'product_partnerships_read') THEN
    CREATE POLICY "product_partnerships_read" ON public.product_partnerships FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'product_partnerships' AND policyname = 'product_partnerships_admin_all') THEN
    CREATE POLICY "product_partnerships_admin_all" ON public.product_partnerships FOR ALL
      USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true))
      WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'partner_link_clicks' AND policyname = 'partner_link_clicks_admin_read') THEN
    CREATE POLICY "partner_link_clicks_admin_read" ON public.partner_link_clicks FOR SELECT
      USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true));
  END IF;
END $$;
