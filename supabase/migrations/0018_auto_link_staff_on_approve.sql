-- =============================================================================
-- 0018_auto_link_staff_on_approve.sql
-- When the Owner approves & activates a Staff user (profiles.role = 'staff'
-- and is_active -> true), automatically link their existing staff_members row
-- (matching by user_id, email, or phone) OR create a new staff_members record
-- automatically so their Staff Portal works immediately with zero manual setup.
-- Also backfills any already-approved staff users (like Khaja).
-- =============================================================================

CREATE OR REPLACE FUNCTION current_staff_member_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT sm.id
  FROM staff_members sm
  JOIN profiles p ON p.id = auth.uid()
  WHERE p.is_active = true
    AND (
      sm.user_id = auth.uid()
      OR (sm.email IS NOT NULL AND p.email IS NOT NULL AND lower(trim(sm.email)) = lower(trim(p.email)))
      OR (
        sm.phone IS NOT NULL
        AND p.phone IS NOT NULL
        AND length(regexp_replace(p.phone, '\D', '', 'g')) >= 7
        AND regexp_replace(sm.phone, '\D', '', 'g') = regexp_replace(p.phone, '\D', '', 'g')
      )
    )
  ORDER BY (sm.user_id = auth.uid()) DESC
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION auto_link_staff_member_on_approve()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing_id uuid;
  v_phone text;
BEGIN
  IF NEW.is_active = true AND NEW.role = 'staff' THEN
    -- Already linked by user_id?
    SELECT id INTO v_existing_id
    FROM staff_members
    WHERE user_id = NEW.id
    LIMIT 1;

    -- Otherwise match by email
    IF v_existing_id IS NULL AND NEW.email IS NOT NULL AND trim(NEW.email) <> '' THEN
      SELECT id INTO v_existing_id
      FROM staff_members
      WHERE lower(trim(email)) = lower(trim(NEW.email))
      LIMIT 1;
    END IF;

    -- Otherwise match by phone digits
    IF v_existing_id IS NULL AND NEW.phone IS NOT NULL AND length(regexp_replace(NEW.phone, '\D', '', 'g')) >= 7 THEN
      SELECT id INTO v_existing_id
      FROM staff_members
      WHERE regexp_replace(phone, '\D', '', 'g') = regexp_replace(NEW.phone, '\D', '', 'g')
      LIMIT 1;
    END IF;

    IF v_existing_id IS NOT NULL THEN
      UPDATE staff_members
      SET user_id = NEW.id,
          email = COALESCE(NULLIF(trim(email), ''), NEW.email)
      WHERE id = v_existing_id
        AND (user_id IS NULL OR user_id = NEW.id);
    ELSE
      v_phone := COALESCE(NULLIF(trim(NEW.phone), ''), '0000000000');
      INSERT INTO staff_members (
        user_id, full_name, phone, email, language_preference, primary_role, daily_rate, rate_mode, is_active
      ) VALUES (
        NEW.id,
        NEW.full_name,
        v_phone,
        NULLIF(trim(NEW.email), ''),
        'English',
        'Staff',
        0,
        'daily',
        true
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_link_staff_on_approve ON public.profiles;
CREATE TRIGGER trg_auto_link_staff_on_approve
  AFTER INSERT OR UPDATE OF is_active, role ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION auto_link_staff_member_on_approve();

-- Immediately link or create staff_members rows for any already-approved staff users
DO $$
DECLARE
  v_p RECORD;
  v_existing_id uuid;
BEGIN
  FOR v_p IN
    SELECT * FROM public.profiles WHERE role = 'staff' AND is_active = true
  LOOP
    v_existing_id := NULL;

    SELECT id INTO v_existing_id FROM public.staff_members WHERE user_id = v_p.id LIMIT 1;

    IF v_existing_id IS NULL AND v_p.email IS NOT NULL AND trim(v_p.email) <> '' THEN
      SELECT id INTO v_existing_id
      FROM public.staff_members
      WHERE lower(trim(email)) = lower(trim(v_p.email))
      LIMIT 1;
    END IF;

    IF v_existing_id IS NULL AND v_p.phone IS NOT NULL AND length(regexp_replace(v_p.phone, '\D', '', 'g')) >= 7 THEN
      SELECT id INTO v_existing_id
      FROM public.staff_members
      WHERE regexp_replace(phone, '\D', '', 'g') = regexp_replace(v_p.phone, '\D', '', 'g')
      LIMIT 1;
    END IF;

    IF v_existing_id IS NOT NULL THEN
      UPDATE public.staff_members
      SET user_id = v_p.id,
          email = COALESCE(NULLIF(trim(email), ''), v_p.email)
      WHERE id = v_existing_id
        AND (user_id IS NULL OR user_id = v_p.id);
    ELSE
      INSERT INTO public.staff_members (
        user_id, full_name, phone, email, language_preference, primary_role, daily_rate, rate_mode, is_active
      ) VALUES (
        v_p.id,
        v_p.full_name,
        COALESCE(NULLIF(trim(v_p.phone), ''), '0000000000'),
        NULLIF(trim(v_p.email), ''),
        'English',
        'Staff',
        0,
        'daily',
        true
      );
    END IF;
  END LOOP;
END;
$$;
