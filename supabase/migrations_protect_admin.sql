-- 회원이 API로 자신의 is_admin 값을 바꾸지 못하게 한다.
-- SQL Editor(postgres)와 service_role에서의 관리자 지정은 그대로 가능하다.
CREATE OR REPLACE FUNCTION public.protect_profile_is_admin()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    IF (TG_OP = 'INSERT' AND NEW.is_admin)
       OR (TG_OP = 'UPDATE' AND NEW.is_admin IS DISTINCT FROM OLD.is_admin) THEN
      RAISE EXCEPTION 'is_admin cannot be changed by users';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_profile_is_admin ON public.profiles;
CREATE TRIGGER protect_profile_is_admin
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_is_admin();
