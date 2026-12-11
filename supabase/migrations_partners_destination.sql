-- 제휴 링크의 이동 주소(추천 코드·UTM 포함). 비어 있으면 제품 URL로 이동합니다.
ALTER TABLE public.product_partnerships ADD COLUMN IF NOT EXISTS destination_url text;
