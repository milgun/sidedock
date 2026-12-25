-- Run only against an empty, disposable database with psql -v ON_ERROR_STOP=1
-- and -v migration=<absolute path to migrations_review_requested_at.sql>.
BEGIN;
CREATE TABLE public.products (
  id uuid PRIMARY KEY,
  status text NOT NULL,
  created_at timestamptz NOT NULL,
  name text
);
CREATE TABLE public.notifications (
  type text NOT NULL,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL
);

INSERT INTO public.products (id, status, created_at) VALUES
  ('00000000-0000-0000-0000-000000000001', 'pending_review', '2020-01-01'),
  ('00000000-0000-0000-0000-000000000002', 'pending_review', '2020-01-02'),
  ('00000000-0000-0000-0000-000000000003', 'draft', '2019-01-01');
INSERT INTO public.notifications (type, payload, created_at) VALUES
  ('product_submitted', '{"product_id":"00000000-0000-0000-0000-000000000001"}', '2021-01-01'),
  ('product_submitted', '{"product_id":"00000000-0000-0000-0000-000000000001"}', '2022-01-01');

\i :migration

DO $$
BEGIN
  IF (SELECT review_requested_at FROM public.products WHERE id = '00000000-0000-0000-0000-000000000001') <> '2022-01-01'::timestamptz
    OR (SELECT review_requested_at FROM public.products WHERE id = '00000000-0000-0000-0000-000000000002') <> '2020-01-02'::timestamptz THEN
    RAISE EXCEPTION 'Existing submissions were not backfilled correctly';
  END IF;
END;
$$;

UPDATE public.products SET status = 'pending_review' WHERE id = '00000000-0000-0000-0000-000000000003';
SELECT pg_sleep(0.01);
UPDATE public.products SET status = 'rejected' WHERE id = '00000000-0000-0000-0000-000000000002';
UPDATE public.products SET status = 'pending_review' WHERE id = '00000000-0000-0000-0000-000000000002';
UPDATE public.products SET name = 'edited' WHERE id = '00000000-0000-0000-0000-000000000003';

DO $$
DECLARE queue uuid[];
BEGIN
  SELECT array_agg(id ORDER BY review_requested_at, created_at, id) INTO queue
  FROM public.products WHERE status = 'pending_review';
  IF queue <> ARRAY[
    '00000000-0000-0000-0000-000000000001'::uuid,
    '00000000-0000-0000-0000-000000000003'::uuid,
    '00000000-0000-0000-0000-000000000002'::uuid
  ] THEN
    RAISE EXCEPTION 'Incorrect submission or resubmission order: %', queue;
  END IF;
END;
$$;
ROLLBACK;
