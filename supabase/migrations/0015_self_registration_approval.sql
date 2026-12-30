-- =============================================================================
-- 0015_self_registration_approval.sql
-- Enables safe self-registration for Manager, Staff, and Presenter accounts.
-- Every new self-registered user ALWAYS starts as is_active = false (pending
-- Owner approval). Client metadata can NEVER grant 'owner' role or is_active=true.
-- =============================================================================

CREATE OR REPLACE FUNCTION handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_has_any_profile boolean;
  v_requested_role text;
  v_final_role user_role;
  v_phone text;
BEGIN
  SELECT EXISTS (SELECT 1 FROM profiles) INTO v_has_any_profile;

  v_requested_role := lower(trim(COALESCE(NEW.raw_user_meta_data ->> 'role', '')));
  v_phone := NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'phone', '')), '');

  IF NOT v_has_any_profile THEN
    -- First ever user bootstraps as active Owner
    v_final_role := 'owner'::user_role;
  ELSIF v_requested_role IN ('manager', 'staff', 'presenter') THEN
    v_final_role := v_requested_role::user_role;
  ELSE
    -- Safe default; never allow self-signup as 'owner'
    v_final_role := 'staff'::user_role;
  END IF;

  INSERT INTO profiles (id, full_name, email, phone, role, is_active)
  VALUES (
    NEW.id,
    COALESCE(
      NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
      split_part(COALESCE(NEW.email, 'user'), '@', 1)
    ),
    COALESCE(NEW.email, ''),
    v_phone,
    v_final_role,
    CASE WHEN NOT v_has_any_profile THEN true ELSE false END
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;
