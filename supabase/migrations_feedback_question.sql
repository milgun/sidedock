-- 메이커가 방문자에게 묻고 싶은 질문 1개 (제품 댓글창 위, /feedback 목록에 표시)
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS feedback_question text;

ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_feedback_question_length;
ALTER TABLE public.products ADD CONSTRAINT products_feedback_question_length
  CHECK (feedback_question IS NULL OR char_length(feedback_question) BETWEEN 1 AND 150);
