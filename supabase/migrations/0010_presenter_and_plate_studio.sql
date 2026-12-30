-- MOIN EVENTS — Migration 0010
-- 1. Dedicated 'presenter' role for Customer Presentation Portal
-- 2. Image & Per-Plate Selling Price columns on recipes & menus
-- 3. Presenter-safe RLS policies (allow presenting & live event cart; block internal costs/payroll/vendors)

ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'presenter';

-- ---------------------------------------------------------------------------
-- 1. Role Helpers (compare via role::text so migration runs safely in 1 pass)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION is_internal_staff()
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
  );
$$;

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

-- ---------------------------------------------------------------------------
-- 2. Visual Assets & Per-Plate Pricing on Recipes / Menus
-- ---------------------------------------------------------------------------
ALTER TABLE recipes ADD COLUMN IF NOT EXISTS image_url text;
ALTER TABLE recipes ADD COLUMN IF NOT EXISTS per_plate_price numeric(12,2) NOT NULL DEFAULT 0 CHECK (per_plate_price >= 0);
ALTER TABLE menus ADD COLUMN IF NOT EXISTS image_url text;

-- Backfill recipe images & sensible per-plate selling rates when unset
UPDATE recipes SET image_url = '/images/dishes/butter-chicken.jpg', per_plate_price = CASE WHEN per_plate_price = 0 THEN 160 ELSE per_plate_price END WHERE lower(name) = 'butter chicken' AND (image_url IS NULL OR per_plate_price = 0);
UPDATE recipes SET image_url = '/images/dishes/chicken-fry.jpg', per_plate_price = CASE WHEN per_plate_price = 0 THEN 150 ELSE per_plate_price END WHERE lower(name) = 'chicken fry' AND (image_url IS NULL OR per_plate_price = 0);
UPDATE recipes SET image_url = '/images/dishes/chicken-biryani.jpg', per_plate_price = CASE WHEN per_plate_price = 0 THEN 220 ELSE per_plate_price END WHERE lower(name) = 'chicken biryani' AND (image_url IS NULL OR per_plate_price = 0);
UPDATE recipes SET image_url = '/images/dishes/bagara-rice.jpg', per_plate_price = CASE WHEN per_plate_price = 0 THEN 110 ELSE per_plate_price END WHERE lower(name) = 'bagara rice' AND (image_url IS NULL OR per_plate_price = 0);
UPDATE recipes SET image_url = '/images/dishes/chicken-curry.jpg', per_plate_price = CASE WHEN per_plate_price = 0 THEN 140 ELSE per_plate_price END WHERE lower(name) = 'chicken curry' AND (image_url IS NULL OR per_plate_price = 0);
UPDATE recipes SET image_url = '/images/dishes/mutton-curry.jpg', per_plate_price = CASE WHEN per_plate_price = 0 THEN 240 ELSE per_plate_price END WHERE lower(name) = 'mutton curry' AND (image_url IS NULL OR per_plate_price = 0);
UPDATE recipes SET image_url = '/images/dishes/mutton-biryani.jpg', per_plate_price = CASE WHEN per_plate_price = 0 THEN 280 ELSE per_plate_price END WHERE lower(name) = 'mutton biryani' AND (image_url IS NULL OR per_plate_price = 0);
UPDATE recipes SET image_url = '/images/dishes/bread-halwa.jpg', per_plate_price = CASE WHEN per_plate_price = 0 THEN 75 ELSE per_plate_price END WHERE lower(name) = 'bread halwa' AND (image_url IS NULL OR per_plate_price = 0);
UPDATE recipes SET image_url = '/images/dishes/rumali-roti.jpg', per_plate_price = CASE WHEN per_plate_price = 0 THEN 35 ELSE per_plate_price END WHERE lower(name) = 'rumali roti' AND (image_url IS NULL OR per_plate_price = 0);
UPDATE recipes SET image_url = '/images/dishes/bagara-rice.jpg', per_plate_price = CASE WHEN per_plate_price = 0 THEN 95 ELSE per_plate_price END WHERE lower(name) = 'kushka rice' AND (image_url IS NULL OR per_plate_price = 0);

-- Sync recipe images & non-zero per-plate prices to matching catalog items if unset
UPDATE catalog_items ci
SET
  image_url = COALESCE(ci.image_url, r.image_url),
  selling_price = CASE WHEN ci.selling_price = 0 THEN r.per_plate_price ELSE ci.selling_price END
FROM recipes r
WHERE lower(ci.name) = lower(r.name);

-- Default curated imagery for menus & stage/decor catalog categories
UPDATE menus
SET image_url = '/images/stages/banquet-buffet.jpg'
WHERE image_url IS NULL;

UPDATE catalog_items ci
SET image_url = CASE
  WHEN lower(cc.name) IN ('stage', 'decoration') THEN '/images/stages/royal-wedding-stage.jpg'
  WHEN lower(cc.name) IN ('lighting', 'sound system', 'furniture', 'photography', 'video') THEN '/images/stages/reception-decor.jpg'
  WHEN lower(cc.name) IN ('catering', 'menus') THEN '/images/stages/banquet-buffet.jpg'
  ELSE '/images/stages/reception-decor.jpg'
END
FROM catalog_categories cc
WHERE ci.category_id = cc.id
  AND ci.image_url IS NULL;

-- ---------------------------------------------------------------------------
-- 3. Presenter-Safe RLS Updates
-- ---------------------------------------------------------------------------
-- Allow presenters to manage event selections (add/remove menus, stages, services, crafted plates)
DROP POLICY IF EXISTS "Booking editors manage event services" ON event_services;
DROP POLICY IF EXISTS "Authorized users manage event services" ON event_services;
CREATE POLICY "Authorized users and presenters manage event services"
  ON event_services FOR ALL
  USING (has_permission('can_edit_bookings') OR is_presenter())
  WITH CHECK (has_permission('can_edit_bookings') OR is_presenter());

DROP POLICY IF EXISTS "Booking editors edit event menus" ON event_menus;
CREATE POLICY "Authorized users and presenters manage event menus"
  ON event_menus FOR ALL
  USING (has_permission('can_edit_bookings') OR is_presenter())
  WITH CHECK (has_permission('can_edit_bookings') OR is_presenter());

-- Allow presenters to create draft customer proposal events & customer records when presenting
DROP POLICY IF EXISTS "Authorized users can insert customers" ON customers;
CREATE POLICY "Authorized users and presenters can insert customers"
  ON customers FOR INSERT
  WITH CHECK (has_permission('can_create_bookings') OR is_presenter());

DROP POLICY IF EXISTS "Authorized users can create events" ON events;
CREATE POLICY "Authorized users and presenters can create events"
  ON events FOR INSERT
  WITH CHECK (has_permission('can_create_bookings') OR is_presenter());

DROP POLICY IF EXISTS "Authorized users can update events" ON events;
CREATE POLICY "Authorized users and presenters can update events"
  ON events FOR UPDATE
  USING (has_permission('can_edit_bookings') OR is_presenter())
  WITH CHECK (has_permission('can_edit_bookings') OR is_presenter());

-- Block presenters from sensitive internal tables (vendors, stock, tasks, transport, payroll, vadakam)
DROP POLICY IF EXISTS "Active users view partners" ON vendors_partners;
CREATE POLICY "Internal staff view partners"
  ON vendors_partners FOR SELECT
  USING (is_internal_staff());

DROP POLICY IF EXISTS "Active users view stock movements" ON stock_movements;
CREATE POLICY "Internal staff view stock movements"
  ON stock_movements FOR SELECT
  USING (is_internal_staff());

DROP POLICY IF EXISTS "Active users view event ingredient plans" ON event_ingredient_plans;
CREATE POLICY "Internal staff view event ingredient plans"
  ON event_ingredient_plans FOR SELECT
  USING (is_internal_staff());

DROP POLICY IF EXISTS "Active users view staff members" ON staff_members;
CREATE POLICY "Internal staff view staff members"
  ON staff_members FOR SELECT
  USING (is_internal_staff());

DROP POLICY IF EXISTS "Active users view staff allocations" ON staff_allocations;
CREATE POLICY "Internal staff view staff allocations"
  ON staff_allocations FOR SELECT
  USING (is_internal_staff());

DROP POLICY IF EXISTS "Active users view salary ledger" ON salary_ledger;
CREATE POLICY "Internal staff view salary ledger"
  ON salary_ledger FOR SELECT
  USING (is_internal_staff());

DROP POLICY IF EXISTS "Active users view vadakam requests" ON vadakam_requests;
CREATE POLICY "Internal staff view vadakam requests"
  ON vadakam_requests FOR SELECT
  USING (is_internal_staff());

DROP POLICY IF EXISTS "Active users view tasks" ON event_tasks;
CREATE POLICY "Internal staff view tasks"
  ON event_tasks FOR SELECT
  USING (is_internal_staff());

DROP POLICY IF EXISTS "Active users view partner assignments" ON partner_assignments;
CREATE POLICY "Internal staff view partner assignments"
  ON partner_assignments FOR SELECT
  USING (is_internal_staff());

DROP POLICY IF EXISTS "Active users view transport" ON transport_bookings;
CREATE POLICY "Internal staff view transport"
  ON transport_bookings FOR SELECT
  USING (is_internal_staff());

DROP POLICY IF EXISTS "Active users view payments" ON customer_payments;
CREATE POLICY "Internal staff view payments"
  ON customer_payments FOR SELECT
  USING (is_internal_staff());

-- Allow presenters to save custom Craft My Plate menus when presenting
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
