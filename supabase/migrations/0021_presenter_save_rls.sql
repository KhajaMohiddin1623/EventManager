-- =============================================================================
-- 0021_presenter_save_rls.sql
-- Ensures the Presenter role can save Custom 3D Plates, menus, stages & event
-- cart items cleanly (fixes "Could not save crafted plate").
-- =============================================================================

CREATE OR REPLACE FUNCTION is_presenter()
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
      AND role::text = 'presenter'
  );
$$;

GRANT EXECUTE ON FUNCTION is_presenter() TO authenticated;

-- Ensure image_url & per_plate_selling_price columns exist
ALTER TABLE recipes
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS per_plate_selling_price numeric(12,2) NOT NULL DEFAULT 0;

ALTER TABLE menus
  ADD COLUMN IF NOT EXISTS image_url text;

-- Allow Presenters to save custom Craft My Plate menus & dishes
DROP POLICY IF EXISTS "Presenters create custom crafted menus" ON menus;
CREATE POLICY "Presenters create custom crafted menus"
  ON menus FOR INSERT
  WITH CHECK (is_presenter() AND is_custom = true);

DROP POLICY IF EXISTS "Presenters add dishes to custom crafted menus" ON menu_dishes;
CREATE POLICY "Presenters add dishes to custom crafted menus"
  ON menu_dishes FOR INSERT
  WITH CHECK (
    is_presenter()
    AND EXISTS (SELECT 1 FROM menus m WHERE m.id = menu_id AND m.is_custom = true)
  );

-- Allow Presenters to attach menus, stages, services & crafted plates to events
DROP POLICY IF EXISTS "Authorized users and presenters manage event services" ON event_services;
CREATE POLICY "Authorized users and presenters manage event services"
  ON event_services FOR ALL
  USING (has_permission('can_edit_bookings') OR is_presenter() OR is_allocated_manager(event_id))
  WITH CHECK (has_permission('can_edit_bookings') OR is_presenter() OR is_allocated_manager(event_id));

DROP POLICY IF EXISTS "Authorized users and presenters manage event menus" ON event_menus;
CREATE POLICY "Authorized users and presenters manage event menus"
  ON event_menus FOR ALL
  USING (has_permission('can_edit_bookings') OR is_presenter() OR is_allocated_manager(event_id))
  WITH CHECK (has_permission('can_edit_bookings') OR is_presenter() OR is_allocated_manager(event_id));

-- Allow Presenters to create draft customer proposals & update event guest count
DROP POLICY IF EXISTS "Authorized users and presenters can insert customers" ON customers;
CREATE POLICY "Authorized users and presenters can insert customers"
  ON customers FOR INSERT
  WITH CHECK (has_permission('can_create_bookings') OR is_presenter());

DROP POLICY IF EXISTS "Authorized users and presenters can create events" ON events;
CREATE POLICY "Authorized users and presenters can create events"
  ON events FOR INSERT
  WITH CHECK (has_permission('can_create_bookings') OR is_presenter());

DROP POLICY IF EXISTS "Authorized users and presenters can update events" ON events;
CREATE POLICY "Authorized users and presenters can update events"
  ON events FOR UPDATE
  USING (has_permission('can_edit_bookings') OR is_presenter() OR is_allocated_manager(id))
  WITH CHECK (has_permission('can_edit_bookings') OR is_presenter() OR is_allocated_manager(id));
