-- =============================================================================
-- 0012_event_allocated_manager.sql
-- Adds optional allocated_manager_id to events so the Owner can assign a
-- manager who gets full event-level access (services, menus, schedule, tasks,
-- transport, expenses, payments, and WhatsApp payment reminders).
-- =============================================================================

ALTER TABLE events
  ADD COLUMN IF NOT EXISTS allocated_manager_id uuid REFERENCES profiles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_events_allocated_manager
  ON events (allocated_manager_id);

CREATE OR REPLACE FUNCTION is_allocated_manager(p_event_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM events e
    JOIN profiles p ON p.id = auth.uid()
    WHERE e.id = p_event_id
      AND e.allocated_manager_id = auth.uid()
      AND p.is_active = true
      AND p.role = 'manager'
  );
$$;

-- Allow allocated manager full control over their assigned event
DROP POLICY IF EXISTS "Authorized users can update events" ON events;
CREATE POLICY "Authorized users can update events"
  ON events FOR UPDATE
  USING (has_permission('can_edit_bookings') OR is_allocated_manager(id))
  WITH CHECK (has_permission('can_edit_bookings') OR is_allocated_manager(id));

-- Event Services (stages, decor, packages)
DROP POLICY IF EXISTS "Authorized users manage event services" ON event_services;
CREATE POLICY "Authorized users manage event services"
  ON event_services FOR ALL
  USING (has_permission('can_edit_bookings') OR is_allocated_manager(event_id))
  WITH CHECK (has_permission('can_edit_bookings') OR is_allocated_manager(event_id));

-- Event Schedule
DROP POLICY IF EXISTS "Authorized users manage event schedule" ON event_schedule_items;
CREATE POLICY "Authorized users manage event schedule"
  ON event_schedule_items FOR ALL
  USING (has_permission('can_edit_bookings') OR is_allocated_manager(event_id))
  WITH CHECK (has_permission('can_edit_bookings') OR is_allocated_manager(event_id));

-- Event Menus
DROP POLICY IF EXISTS "Booking editors edit event menus" ON event_menus;
CREATE POLICY "Booking editors edit event menus"
  ON event_menus FOR ALL
  USING (has_permission('can_edit_bookings') OR is_allocated_manager(event_id))
  WITH CHECK (has_permission('can_edit_bookings') OR is_allocated_manager(event_id));

-- Tasks, Transport, Expenses, Customer Payments, Closure
DROP POLICY IF EXISTS "Booking editors manage tasks" ON event_tasks;
CREATE POLICY "Booking editors manage tasks"
  ON event_tasks FOR ALL
  USING (has_permission('can_edit_bookings') OR (event_id IS NOT NULL AND is_allocated_manager(event_id)))
  WITH CHECK (has_permission('can_edit_bookings') OR (event_id IS NOT NULL AND is_allocated_manager(event_id)));

DROP POLICY IF EXISTS "Booking editors manage transport" ON transport_bookings;
CREATE POLICY "Booking editors manage transport"
  ON transport_bookings FOR ALL
  USING (has_permission('can_edit_bookings') OR (event_id IS NOT NULL AND is_allocated_manager(event_id)))
  WITH CHECK (has_permission('can_edit_bookings') OR (event_id IS NOT NULL AND is_allocated_manager(event_id)));

DROP POLICY IF EXISTS "Authorized users record expenses" ON expenses;
CREATE POLICY "Authorized users record expenses"
  ON expenses FOR INSERT
  WITH CHECK (has_permission('can_record_payments') OR (event_id IS NOT NULL AND is_allocated_manager(event_id)));

DROP POLICY IF EXISTS "Authorized users record payments" ON customer_payments;
CREATE POLICY "Authorized users record payments"
  ON customer_payments FOR INSERT
  WITH CHECK (has_permission('can_record_payments') OR is_allocated_manager(event_id));

DROP POLICY IF EXISTS "Booking editors manage closure items" ON event_closure_items;
CREATE POLICY "Booking editors manage closure items"
  ON event_closure_items FOR ALL
  USING (has_permission('can_edit_bookings') OR is_allocated_manager(event_id))
  WITH CHECK (has_permission('can_edit_bookings') OR is_allocated_manager(event_id));

GRANT EXECUTE ON FUNCTION is_allocated_manager(uuid) TO authenticated;
