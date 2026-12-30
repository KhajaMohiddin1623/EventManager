-- =============================================================================
-- 0016_auto_confirm_on_approve.sql
-- When the Owner approves & activates a user (profiles.is_active -> true),
-- automatically confirm their email in auth.users so they can sign in right
-- away without needing an email confirmation link.
-- Also confirms any users who are already approved (is_active = true).
-- =============================================================================

CREATE OR REPLACE FUNCTION auto_confirm_user_on_approve()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NEW.is_active = true AND COALESCE(OLD.is_active, false) = false THEN
    UPDATE auth.users
    SET email_confirmed_at = COALESCE(email_confirmed_at, now())
    WHERE id = NEW.id
      AND email_confirmed_at IS NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_confirm_on_approve ON public.profiles;
CREATE TRIGGER trg_auto_confirm_on_approve
  AFTER UPDATE OF is_active ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION auto_confirm_user_on_approve();

-- Immediately confirm email for any users you have already approved
UPDATE auth.users u
SET email_confirmed_at = now()
FROM public.profiles p
WHERE p.id = u.id
  AND p.is_active = true
  AND u.email_confirmed_at IS NULL;
