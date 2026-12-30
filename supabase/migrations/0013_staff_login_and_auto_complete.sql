-- =============================================================================
-- 0013_staff_login_and_auto_complete.sql
-- 1. Adds 'staff' role to user_role enum for dedicated Staff Portal login.
-- 2. Links staff_members.user_id to profiles(id) so staff only see their own
--    allocations, salary wallet, Vadakam advances, and profile info.
-- 3. Auto-completes past confirmed events (event_date < CURRENT_DATE) and
--    credits allocated staff salary balances inside credit_due_staff_salaries().
-- 4. Prevents booking brand-new events in the past via check trigger on INSERT.
-- =============================================================================

ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'staff';

ALTER TABLE staff_members
  ADD COLUMN IF NOT EXISTS user_id uuid UNIQUE REFERENCES profiles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_staff_members_user_id
  ON staff_members (user_id);

-- Auto-complete past confirmed events AND credit allocated staff balances (idempotent)
CREATE OR REPLACE FUNCTION credit_due_staff_salaries()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer := 0;
  v_rec RECORD;
  v_amount numeric(12,2);
  v_deksha integer;
BEGIN
  IF NOT current_user_is_active() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  -- 1. Automatically end/complete any confirmed events whose date has passed
  UPDATE events
  SET booking_status = 'completed',
      updated_at = now()
  WHERE booking_status = 'confirmed'
    AND event_date < CURRENT_DATE;

  -- 2. Automatically credit every allocated staff member's wallet balance
  FOR v_rec IN
    SELECT
      sa.*,
      e.event_date,
      e.guest_count,
      e.deksha_count AS event_deksha_count,
      e.booking_ref
    FROM staff_allocations sa
    JOIN events e ON e.id = sa.event_id
    LEFT JOIN salary_ledger sl ON sl.allocation_id = sa.id
    WHERE sl.id IS NULL
      AND sa.status <> 'cancelled'
      AND e.booking_status <> 'cancelled'
      AND e.event_date < CURRENT_DATE
  LOOP
    v_deksha := GREATEST(v_rec.deksha_count, v_rec.event_deksha_count, 0);

    IF v_rec.rate_mode_snapshot = 'daily' THEN
      v_amount := round(v_rec.daily_rate_snapshot * v_rec.days_worked, 2);
    ELSIF v_rec.rate_mode_snapshot = 'per_deksha' THEN
      v_amount := round(v_deksha * v_rec.per_deksha_rate_snapshot, 2);
    ELSIF v_rec.rate_mode_snapshot = 'daily_plus_deksha' THEN
      v_amount := round((v_rec.daily_rate_snapshot * v_rec.days_worked) + (v_deksha * v_rec.per_deksha_rate_snapshot), 2);
    ELSIF v_rec.rate_mode_snapshot = 'per_guest_tier' THEN
      v_amount := round(v_rec.guest_count * v_rec.per_guest_rate_snapshot, 2);
    ELSE
      v_amount := round(v_rec.daily_rate_snapshot * v_rec.days_worked, 2);
    END IF;

    INSERT INTO salary_ledger (
      staff_id, event_id, allocation_id, entry_type, amount, earned_date, calculation_notes, created_by
    ) VALUES (
      v_rec.staff_id,
      v_rec.event_id,
      v_rec.id,
      'automatic_earning',
      v_amount,
      v_rec.event_date,
      format('%s · Mode: %s · Days: %s · Deksha: %s · Guests: %s',
        v_rec.booking_ref, v_rec.rate_mode_snapshot, v_rec.days_worked, v_deksha, v_rec.guest_count),
      auth.uid()
    )
    ON CONFLICT (allocation_id) DO NOTHING;

    UPDATE staff_allocations SET status = 'completed' WHERE id = v_rec.id AND status IN ('assigned', 'confirmed');
    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

-- Helper: return current staff member's own staff_members.id (linked by user_id or matching email)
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
      OR (sm.email IS NOT NULL AND lower(sm.email) = lower(p.email))
    )
  ORDER BY (sm.user_id = auth.uid()) DESC
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION current_staff_member_id() TO authenticated;

-- Block inserting brand-new events on past dates
CREATE OR REPLACE FUNCTION prevent_past_event_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.event_date < CURRENT_DATE THEN
    RAISE EXCEPTION 'PAST_EVENT_DATE: Cannot book a new event for a past date (%).', NEW.event_date;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_past_event_insert ON events;
CREATE TRIGGER trg_prevent_past_event_insert
  BEFORE INSERT ON events
  FOR EACH ROW EXECUTE FUNCTION prevent_past_event_insert();
