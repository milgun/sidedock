-- 기존 요청은 관리자 알림의 마지막 제출 시각을 사용하고, 알림이 없으면 생성 시각으로 추정한다.
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS review_requested_at timestamptz;

UPDATE public.products AS p
SET review_requested_at = COALESCE(
  (SELECT max(n.created_at)
   FROM public.notifications AS n
   WHERE n.type = 'product_submitted' AND n.payload->>'product_id' = p.id::text),
  p.created_at
)
WHERE p.status = 'pending_review' AND p.review_requested_at IS NULL;

CREATE OR REPLACE FUNCTION public.set_product_review_requested_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'pending_review' THEN
    NEW.review_requested_at := clock_timestamp();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS products_review_requested_at ON public.products;
CREATE TRIGGER products_review_requested_at
  BEFORE INSERT OR UPDATE OF status ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_product_review_requested_at();

CREATE INDEX IF NOT EXISTS products_review_queue_idx
  ON public.products(review_requested_at, created_at, id) WHERE status = 'pending_review';
