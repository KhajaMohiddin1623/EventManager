-- =============================================================================
-- 0014_staff_wallet_rls.sql
-- Tightens RLS for the 'staff' role so a logged-in staff member can strictly
-- view ONLY their own profile, event allocations, salary ledger credits,
-- Vadakam advances, and salary payouts (for accurate Wallet Balance Due).
-- =============================================================================

CREATE OR REPLACE FUNCTION is_internal_user()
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
      AND role IN ('owner', 'manager')
  );
$$;

GRANT EXECUTE ON FUNCTION is_internal_user() TO authenticated;

-- 1. Staff members: internal users see all; staff user sees only self
DROP POLICY IF EXISTS "Active users view staff members" ON staff_members;
CREATE POLICY "Active users view staff members"
  ON staff_members FOR SELECT
  USING (is_internal_user() OR id = current_staff_member_id());

-- 2. Staff allocations: internal users see all; staff user sees only own
DROP POLICY IF EXISTS "Active users view staff allocations" ON staff_allocations;
CREATE POLICY "Active users view staff allocations"
  ON staff_allocations FOR SELECT
  USING (is_internal_user() OR staff_id = current_staff_member_id());

-- 3. Salary ledger: internal users see all; staff user sees only own
DROP POLICY IF EXISTS "Active users view salary ledger" ON salary_ledger;
CREATE POLICY "Active users view salary ledger"
  ON salary_ledger FOR SELECT
  USING (is_internal_user() OR staff_id = current_staff_member_id());

-- 4. Vadakam requests: internal users see all; staff user sees only own
DROP POLICY IF EXISTS "Active users view vadakam requests" ON vadakam_requests;
CREATE POLICY "Active users view vadakam requests"
  ON vadakam_requests FOR SELECT
  USING (is_internal_user() OR staff_id = current_staff_member_id());

-- 5. Staff payouts: authorized financial users see all; staff user sees only own
DROP POLICY IF EXISTS "Authorized users view staff payouts" ON staff_payouts;
CREATE POLICY "Authorized users view staff payouts"
  ON staff_payouts FOR SELECT
  USING (
    has_permission('can_view_financials')
    OR has_permission('can_manage_salary_rules')
    OR staff_id = current_staff_member_id()
  );
