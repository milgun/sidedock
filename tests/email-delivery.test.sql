-- Run only against an empty, disposable database with psql -v ON_ERROR_STOP=1
-- and -v migration=<absolute path to migrations_email_delivery.sql>.
BEGIN;
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE ROLE service_role;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE TABLE public.products (id uuid PRIMARY KEY);
CREATE TABLE public.email_delivery_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  ses_override_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
INSERT INTO public.email_delivery_settings (id, ses_override_until) VALUES (true, '2030-01-01Z');

\i :migration
\i :migration

DO $$
BEGIN
  IF (SELECT fallback_override_until FROM public.email_delivery_settings) IS DISTINCT FROM '2030-01-01Z'::timestamptz THEN
    RAISE EXCEPTION 'Existing override column was not renamed';
  END IF;
END;
$$;

INSERT INTO auth.users VALUES
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002');
INSERT INTO public.products VALUES ('00000000-0000-0000-0000-000000000003');

DO $$
BEGIN
  IF NOT public.claim_upvote_email('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003')
    OR public.claim_upvote_email('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003')
    OR NOT public.claim_upvote_email('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003') THEN
    RAISE EXCEPTION 'Upvote email rate limit failed';
  END IF;
  IF has_function_privilege('authenticated', 'public.claim_upvote_email(uuid,uuid)', 'EXECUTE')
    OR NOT has_function_privilege('service_role', 'public.claim_upvote_email(uuid,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Upvote email function permissions are incorrect';
  END IF;
  IF has_table_privilege('authenticated', 'public.email_delivery_settings', 'UPDATE') THEN
    RAISE EXCEPTION 'Unprivileged users can change the delivery mode';
  END IF;
END;
$$;

UPDATE public.upvote_email_limits SET last_attempt_at = now() - interval '1 hour';
DO $$
BEGIN
  IF NOT public.claim_upvote_email('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003') THEN
    RAISE EXCEPTION 'Expired upvote email limit did not reset';
  END IF;
END;
$$;
ROLLBACK;
