-- =============================================================================
-- 0019_staff_provisioning_and_self_profile.sql
-- 1. Owner-only RPC owner_provision_staff_user() to instantly activate and
--    confirm a newly created business login account without logging Owner out.
-- 2. Lets Staff & Managers edit their own profile details, photo, and password
--    while strictly blocking ANY changes to salary, rates, role, or status.
-- 3. Storage RLS allowing a staff user to upload/update their own photo only.
-- =============================================================================

-- 1. Owner RPC to activate & confirm a provisioned Auth account
CREATE OR REPLACE FUNCTION owner_provision_staff_user(
  p_user_id uuid,
  p_staff_id uuid,
  p_full_name text,
  p_phone text,
  p_email text,
  p_role user_role DEFAULT 'staff'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT is_owner() THEN
    RAISE EXCEPTION 'Only the Owner can provision and activate accounts.';
  END IF;

  IF p_role = 'owner' THEN
    RAISE EXCEPTION 'Cannot provision owner role through staff helper.';
  END IF;

  UPDATE auth.users
  SET email_confirmed_at = COALESCE(email_confirmed_at, now())
  WHERE id = p_user_id;

  INSERT INTO public.profiles (id, full_name, email, phone, role, is_active)
  VALUES (
    p_user_id,
    trim(p_full_name),
    lower(trim(p_email)),
    NULLIF(trim(p_phone), ''),
    p_role,
    true
  )
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email,
    phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
    role = EXCLUDED.role,
    is_active = true,
    updated_at = now();

  IF p_staff_id IS NOT NULL THEN
    UPDATE public.staff_members
    SET user_id = p_user_id,
        email = lower(trim(p_email))
    WHERE id = p_staff_id;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION owner_provision_staff_user(uuid, uuid, text, text, text, user_role) TO authenticated;

-- 2. Strict trigger: non-owners / non-salary-managers can NEVER change salary, rates, role, or status
CREATE OR REPLACE FUNCTION guard_staff_salary_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT (is_owner() OR has_permission('can_manage_salary_rules')) THEN
    IF NEW.daily_rate IS DISTINCT FROM OLD.daily_rate
       OR NEW.rate_mode IS DISTINCT FROM OLD.rate_mode
       OR NEW.per_deksha_rate IS DISTINCT FROM OLD.per_deksha_rate
       OR NEW.per_guest_rate IS DISTINCT FROM OLD.per_guest_rate
       OR NEW.primary_role IS DISTINCT FROM OLD.primary_role
       OR NEW.is_active IS DISTINCT FROM OLD.is_active
       OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      RAISE EXCEPTION 'Only the Owner can change salary, rates, role, or active status.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_staff_salary_fields ON public.staff_members;
CREATE TRIGGER trg_guard_staff_salary_fields
  BEFORE UPDATE ON public.staff_members
  FOR EACH ROW EXECUTE FUNCTION guard_staff_salary_fields();

-- 3. Allow a staff member to update their own profile row (salary locked by trigger above)
DROP POLICY IF EXISTS "Staff member updates own profile" ON public.staff_members;
CREATE POLICY "Staff member updates own profile"
  ON public.staff_members FOR UPDATE
  USING (id = current_staff_member_id())
  WITH CHECK (id = current_staff_member_id());

-- 4. Allow a staff member to upload/update their own photo in staff-photos bucket
DROP POLICY IF EXISTS "Staff member uploads own photo" ON storage.objects;
CREATE POLICY "Staff member uploads own photo"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'staff-photos'
    AND current_staff_member_id() IS NOT NULL
    AND (storage.foldername(name))[1] = current_staff_member_id()::text
  );

DROP POLICY IF EXISTS "Staff member updates own photo" ON storage.objects;
CREATE POLICY "Staff member updates own photo"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'staff-photos'
    AND current_staff_member_id() IS NOT NULL
    AND (storage.foldername(name))[1] = current_staff_member_id()::text
  );
