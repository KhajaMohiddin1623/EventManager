-- =============================================================================
-- 0022_security_hardening_final.sql
-- Production security & allocated-manager completeness patch:
-- 1. CRITICAL FIX: Restricts has_permission() strictly to role IN ('owner', 'manager')
--    so self-registered 'staff' or 'presenter' accounts can NEVER escalate via
--    default true flags inside profiles.permissions JSON.
-- 2. Completes allocated-manager RLS on expenses (SELECT), staff_allocations (ALL),
--    and partner_assignments (ALL).
-- 3. Ensures default permissions on new 'staff' and 'presenter' profiles are all false.
-- =============================================================================

-- 1. Restrict has_permission() strictly to Owner & Manager roles
CREATE OR REPLACE FUNCTION has_permission(perm text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid()
      AND is_active = true
      AND role::text IN ('owner', 'manager')
      AND (
        role::text = 'owner'
        OR COALESCE((permissions ->> perm)::boolean, false) = true
      )
  );
$$;

-- 2. Complete allocated-manager full access on their assigned event
DROP POLICY IF EXISTS "Authorized users view expenses" ON expenses;
CREATE POLICY "Authorized users view expenses"
  ON expenses FOR SELECT
  USING (
    has_permission('can_view_financials')
    OR has_permission('can_record_payments')
    OR (event_id IS NOT NULL AND is_allocated_manager(event_id))
  );

DROP POLICY IF EXISTS "Staff managers manage staff allocations" ON staff_allocations;
CREATE POLICY "Staff managers manage staff allocations"
  ON staff_allocations FOR ALL
  USING (has_permission('can_manage_staff') OR is_allocated_manager(event_id))
  WITH CHECK (has_permission('can_manage_staff') OR is_allocated_manager(event_id));

DROP POLICY IF EXISTS "Vendor managers manage partner assignments" ON partner_assignments;
CREATE POLICY "Vendor managers manage partner assignments"
  ON partner_assignments FOR ALL
  USING (has_permission('can_manage_vendors') OR is_allocated_manager(event_id))
  WITH CHECK (has_permission('can_manage_vendors') OR is_allocated_manager(event_id));

-- 3. Clear any inherited default permissions on existing staff/presenter profiles
UPDATE profiles
SET permissions = '{}'::jsonb
WHERE role::text IN ('staff', 'presenter')
  AND permissions <> '{}'::jsonb;

-- 4. Clean out any non-owner defaults inside handle_new_auth_user()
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
    v_final_role := 'owner'::user_role;
  ELSIF v_requested_role IN ('manager', 'staff', 'presenter') THEN
    v_final_role := v_requested_role::user_role;
  ELSE
    v_final_role := 'staff'::user_role;
  END IF;

  INSERT INTO profiles (id, full_name, email, phone, role, is_active, permissions)
  VALUES (
    NEW.id,
    COALESCE(
      NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
      split_part(COALESCE(NEW.email, 'user'), '@', 1)
    ),
    COALESCE(NEW.email, ''),
    v_phone,
    v_final_role,
    CASE WHEN NOT v_has_any_profile THEN true ELSE false END,
    CASE
      WHEN v_final_role::text IN ('staff', 'presenter') THEN '{}'::jsonb
      ELSE '{
        "can_create_bookings": true,
        "can_edit_bookings": true,
        "can_delete_bookings": false,
        "can_view_financials": false,
        "can_record_payments": true,
        "can_delete_financial_records": false,
        "can_manage_inventory": false,
        "can_adjust_stock": false,
        "can_manage_staff": true,
        "can_override_staff_conflicts": false,
        "can_approve_vadakam": false,
        "can_manage_salary_rules": false,
        "can_manage_catalog": true,
        "can_manage_vendors": true,
        "can_export_backups": false
      }'::jsonb
    END
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;
