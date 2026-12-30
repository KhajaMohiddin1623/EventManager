-- MOIN EVENTS — Migration 0009
-- 1. Seed all 10 dishes into catalog_items under 'Menus' (preserving existing Chicken Biryani if present)
-- 2. Add sync_recipes_to_catalog() RPC
-- 3. Add get_menu_recommendations() AI association-rule & trending RPC over real bookings

DO $$
DECLARE
  v_menus_cat_id uuid;
  v_dish text;
BEGIN
  SELECT id INTO v_menus_cat_id FROM catalog_categories WHERE lower(name) = 'menus' LIMIT 1;
  IF v_menus_cat_id IS NULL THEN
    INSERT INTO catalog_categories (name, sort_order) VALUES ('Menus', 2) RETURNING id INTO v_menus_cat_id;
  END IF;

  FOREACH v_dish IN ARRAY ARRAY[
    'Butter Chicken',
    'Chicken Fry',
    'Chicken Biryani',
    'Bagara Rice',
    'Chicken Curry',
    'Mutton Curry',
    'Mutton Biryani',
    'Bread Halwa',
    'Rumali Roti',
    'Kushka Rice'
  ] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM catalog_items WHERE lower(name) = lower(v_dish)
    ) THEN
      INSERT INTO catalog_items (
        category_id,
        name,
        customer_description,
        pricing_method,
        unit_label,
        selling_price,
        internal_cost,
        fulfillment_type,
        is_available,
        is_active
      ) VALUES (
        v_menus_cat_id,
        v_dish,
        'Prepared fresh by MOIN EVENTS Catering',
        'per_person',
        'plate',
        0,
        0,
        'in_house',
        true,
        true
      );
    END IF;
  END LOOP;
END $$;

-- Publish any recipes not yet in catalog_items into the 'Menus' category
CREATE OR REPLACE FUNCTION sync_recipes_to_catalog()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_menus_cat_id uuid;
  v_inserted integer := 0;
  v_rec RECORD;
BEGIN
  IF NOT has_permission('can_manage_catalog') THEN
    RAISE EXCEPTION 'Permission can_manage_catalog is required.';
  END IF;

  SELECT id INTO v_menus_cat_id FROM catalog_categories WHERE lower(name) = 'menus' LIMIT 1;
  IF v_menus_cat_id IS NULL THEN
    INSERT INTO catalog_categories (name, sort_order) VALUES ('Menus', 2) RETURNING id INTO v_menus_cat_id;
  END IF;

  FOR v_rec IN
    SELECT r.name, r.category
    FROM recipes r
    WHERE r.is_active = true
      AND NOT EXISTS (
        SELECT 1 FROM catalog_items ci WHERE lower(ci.name) = lower(r.name)
      )
  LOOP
    INSERT INTO catalog_items (
      category_id,
      name,
      customer_description,
      pricing_method,
      unit_label,
      selling_price,
      internal_cost,
      fulfillment_type,
      is_available,
      is_active
    ) VALUES (
      v_menus_cat_id,
      v_rec.name,
      format('%s — Prepared fresh by MOIN EVENTS Catering', v_rec.category),
      'per_person',
      'plate',
      0,
      0,
      'in_house',
      true,
      true
    );
    v_inserted := v_inserted + 1;
  END LOOP;

  RETURN v_inserted;
END;
$$;

-- Server-side AI association-rule & trending analytics across real saved bookings
CREATE OR REPLACE FUNCTION get_menu_recommendations(
  p_selected_items text[] DEFAULT '{}',
  p_event_type text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total_bookings integer := 0;
  v_trending jsonb := '[]'::jsonb;
  v_co_selections jsonb := '[]'::jsonb;
  v_event_pairings jsonb := '[]'::jsonb;
BEGIN
  IF NOT current_user_is_active() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  WITH active_events AS (
    SELECT id, event_type_name, event_date
    FROM events
    WHERE booking_status <> 'cancelled'
  ),
  event_items AS (
    SELECT DISTINCT
      ae.id AS event_id,
      ae.event_type_name,
      ae.event_date,
      es.item_name,
      es.category_name
    FROM active_events ae
    JOIN event_services es ON es.event_id = ae.id
    WHERE es.fulfillment_status <> 'cancelled'
    UNION
    SELECT DISTINCT
      ae.id AS event_id,
      ae.event_type_name,
      ae.event_date,
      r.name AS item_name,
      'Menus'::text AS category_name
    FROM active_events ae
    JOIN event_menus em ON em.event_id = ae.id
    JOIN menu_dishes md ON md.menu_id = em.menu_id
    JOIN recipes r ON r.id = md.recipe_id
  )
  SELECT COUNT(DISTINCT event_id) INTO v_total_bookings FROM event_items;

  WITH active_events AS (
    SELECT id, event_type_name, event_date
    FROM events
    WHERE booking_status <> 'cancelled'
  ),
  event_items AS (
    SELECT DISTINCT
      ae.id AS event_id,
      ae.event_type_name,
      ae.event_date,
      es.item_name,
      es.category_name
    FROM active_events ae
    JOIN event_services es ON es.event_id = ae.id
    WHERE es.fulfillment_status <> 'cancelled'
    UNION
    SELECT DISTINCT
      ae.id AS event_id,
      ae.event_type_name,
      ae.event_date,
      r.name AS item_name,
      'Menus'::text AS category_name
    FROM active_events ae
    JOIN event_menus em ON em.event_id = ae.id
    JOIN menu_dishes md ON md.menu_id = em.menu_id
    JOIN recipes r ON r.id = md.recipe_id
  ),
  trending_agg AS (
    SELECT
      item_name,
      MIN(category_name) AS category_name,
      COUNT(*)::int AS booking_count,
      COUNT(*) FILTER (WHERE event_date >= CURRENT_DATE - INTERVAL '30 days')::int AS recent_count
    FROM event_items
    GROUP BY item_name
    ORDER BY recent_count DESC, booking_count DESC, item_name ASC
    LIMIT 10
  )
  SELECT COALESCE(jsonb_agg(to_jsonb(t)), '[]'::jsonb) INTO v_trending FROM trending_agg t;

  IF array_length(p_selected_items, 1) IS NOT NULL THEN
    WITH active_events AS (
      SELECT id, event_type_name
      FROM events
      WHERE booking_status <> 'cancelled'
    ),
    event_items AS (
      SELECT DISTINCT
        ae.id AS event_id,
        es.item_name,
        es.category_name
      FROM active_events ae
      JOIN event_services es ON es.event_id = ae.id
      WHERE es.fulfillment_status <> 'cancelled'
      UNION
      SELECT DISTINCT
        ae.id AS event_id,
        r.name AS item_name,
        'Menus'::text AS category_name
      FROM active_events ae
      JOIN event_menus em ON em.event_id = ae.id
      JOIN menu_dishes md ON md.menu_id = em.menu_id
      JOIN recipes r ON r.id = md.recipe_id
    ),
    matching_events AS (
      SELECT DISTINCT event_id
      FROM event_items
      WHERE lower(item_name) = ANY (SELECT lower(x) FROM unnest(p_selected_items) AS x)
    ),
    co_agg AS (
      SELECT
        ei.item_name,
        MIN(ei.category_name) AS category_name,
        COUNT(DISTINCT ei.event_id)::int AS co_count,
        (SELECT COUNT(*)::int FROM matching_events) AS base_count,
        ROUND(
          (COUNT(DISTINCT ei.event_id)::numeric / GREATEST((SELECT COUNT(*) FROM matching_events), 1)) * 100,
          1
        ) AS confidence_pct
      FROM event_items ei
      JOIN matching_events me ON me.event_id = ei.event_id
      WHERE NOT (lower(ei.item_name) = ANY (SELECT lower(x) FROM unnest(p_selected_items) AS x))
      GROUP BY ei.item_name
      ORDER BY co_count DESC, confidence_pct DESC, ei.item_name ASC
      LIMIT 8
    )
    SELECT COALESCE(jsonb_agg(to_jsonb(c)), '[]'::jsonb) INTO v_co_selections FROM co_agg c;
  END IF;

  IF p_event_type IS NOT NULL AND trim(p_event_type) <> '' THEN
    WITH active_events AS (
      SELECT id, event_type_name
      FROM events
      WHERE booking_status <> 'cancelled'
        AND lower(event_type_name) = lower(p_event_type)
    ),
    event_items AS (
      SELECT DISTINCT
        ae.id AS event_id,
        es.item_name,
        es.category_name
      FROM active_events ae
      JOIN event_services es ON es.event_id = ae.id
      WHERE es.fulfillment_status <> 'cancelled'
    ),
    ev_agg AS (
      SELECT
        item_name,
        MIN(category_name) AS category_name,
        COUNT(DISTINCT event_id)::int AS booking_count,
        ROUND(
          (COUNT(DISTINCT event_id)::numeric / GREATEST((SELECT COUNT(*) FROM active_events), 1)) * 100,
          1
        ) AS adoption_pct
      FROM event_items
      GROUP BY item_name
      ORDER BY booking_count DESC, item_name ASC
      LIMIT 6
    )
    SELECT COALESCE(jsonb_agg(to_jsonb(e)), '[]'::jsonb) INTO v_event_pairings FROM ev_agg e;
  END IF;

  RETURN jsonb_build_object(
    'total_bookings_analyzed', v_total_bookings,
    'trending_items', v_trending,
    'co_selections', v_co_selections,
    'event_type_pairings', v_event_pairings
  );
END;
$$;

GRANT EXECUTE ON FUNCTION sync_recipes_to_catalog() TO authenticated;
GRANT EXECUTE ON FUNCTION get_menu_recommendations(text[], text) TO authenticated;
