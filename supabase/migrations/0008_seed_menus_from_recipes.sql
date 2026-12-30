-- MOIN EVENTS — Migration 0008
-- Seed Catering Menus composed from the 10 seeded recipes (idempotent).
-- Note: Selling prices default to 0 so the Owner can configure real menu pricing in Catering & Menus.

DO $$
DECLARE
  v_menu_id uuid;
  v_recipe_id uuid;
  v_idx integer;
  v_dish_name text;
BEGIN
  -- Helper logic repeated cleanly per menu

  -- 1. Classic Chicken Biryani Menu
  SELECT id INTO v_menu_id FROM menus WHERE lower(name) = lower('Classic Chicken Biryani Menu') LIMIT 1;
  IF v_menu_id IS NULL THEN
    INSERT INTO menus (name, description, per_person_selling_price, fixed_menu_price, is_custom)
    VALUES ('Classic Chicken Biryani Menu', 'Chicken Biryani, Chicken Fry, and Bread Halwa', 0, 0, false)
    RETURNING id INTO v_menu_id;
  END IF;
  DELETE FROM menu_dishes WHERE menu_id = v_menu_id;
  v_idx := 0;
  FOREACH v_dish_name IN ARRAY ARRAY['Chicken Biryani', 'Chicken Fry', 'Bread Halwa'] LOOP
    SELECT id INTO v_recipe_id FROM recipes WHERE lower(name) = lower(v_dish_name) LIMIT 1;
    IF v_recipe_id IS NOT NULL THEN
      INSERT INTO menu_dishes (menu_id, recipe_id, portion_multiplier, sort_order)
      VALUES (v_menu_id, v_recipe_id, 1, v_idx);
      v_idx := v_idx + 1;
    END IF;
  END LOOP;

  -- 2. Royal Mutton Biryani Menu
  SELECT id INTO v_menu_id FROM menus WHERE lower(name) = lower('Royal Mutton Biryani Menu') LIMIT 1;
  IF v_menu_id IS NULL THEN
    INSERT INTO menus (name, description, per_person_selling_price, fixed_menu_price, is_custom)
    VALUES ('Royal Mutton Biryani Menu', 'Mutton Biryani, Chicken Fry, and Bread Halwa', 0, 0, false)
    RETURNING id INTO v_menu_id;
  END IF;
  DELETE FROM menu_dishes WHERE menu_id = v_menu_id;
  v_idx := 0;
  FOREACH v_dish_name IN ARRAY ARRAY['Mutton Biryani', 'Chicken Fry', 'Bread Halwa'] LOOP
    SELECT id INTO v_recipe_id FROM recipes WHERE lower(name) = lower(v_dish_name) LIMIT 1;
    IF v_recipe_id IS NOT NULL THEN
      INSERT INTO menu_dishes (menu_id, recipe_id, portion_multiplier, sort_order)
      VALUES (v_menu_id, v_recipe_id, 1, v_idx);
      v_idx := v_idx + 1;
    END IF;
  END LOOP;

  -- 3. Bagara Rice & Chicken Combo
  SELECT id INTO v_menu_id FROM menus WHERE lower(name) = lower('Bagara Rice & Chicken Combo') LIMIT 1;
  IF v_menu_id IS NULL THEN
    INSERT INTO menus (name, description, per_person_selling_price, fixed_menu_price, is_custom)
    VALUES ('Bagara Rice & Chicken Combo', 'Bagara Rice, Chicken Curry, Chicken Fry, and Bread Halwa', 0, 0, false)
    RETURNING id INTO v_menu_id;
  END IF;
  DELETE FROM menu_dishes WHERE menu_id = v_menu_id;
  v_idx := 0;
  FOREACH v_dish_name IN ARRAY ARRAY['Bagara Rice', 'Chicken Curry', 'Chicken Fry', 'Bread Halwa'] LOOP
    SELECT id INTO v_recipe_id FROM recipes WHERE lower(name) = lower(v_dish_name) LIMIT 1;
    IF v_recipe_id IS NOT NULL THEN
      INSERT INTO menu_dishes (menu_id, recipe_id, portion_multiplier, sort_order)
      VALUES (v_menu_id, v_recipe_id, 1, v_idx);
      v_idx := v_idx + 1;
    END IF;
  END LOOP;

  -- 4. Bagara Rice & Mutton Feast
  SELECT id INTO v_menu_id FROM menus WHERE lower(name) = lower('Bagara Rice & Mutton Feast') LIMIT 1;
  IF v_menu_id IS NULL THEN
    INSERT INTO menus (name, description, per_person_selling_price, fixed_menu_price, is_custom)
    VALUES ('Bagara Rice & Mutton Feast', 'Bagara Rice, Mutton Curry, Butter Chicken, Rumali Roti, and Bread Halwa', 0, 0, false)
    RETURNING id INTO v_menu_id;
  END IF;
  DELETE FROM menu_dishes WHERE menu_id = v_menu_id;
  v_idx := 0;
  FOREACH v_dish_name IN ARRAY ARRAY['Bagara Rice', 'Mutton Curry', 'Butter Chicken', 'Rumali Roti', 'Bread Halwa'] LOOP
    SELECT id INTO v_recipe_id FROM recipes WHERE lower(name) = lower(v_dish_name) LIMIT 1;
    IF v_recipe_id IS NOT NULL THEN
      INSERT INTO menu_dishes (menu_id, recipe_id, portion_multiplier, sort_order)
      VALUES (v_menu_id, v_recipe_id, 1, v_idx);
      v_idx := v_idx + 1;
    END IF;
  END LOOP;

  -- 5. Kushka Rice & Curry Special
  SELECT id INTO v_menu_id FROM menus WHERE lower(name) = lower('Kushka Rice & Curry Special') LIMIT 1;
  IF v_menu_id IS NULL THEN
    INSERT INTO menus (name, description, per_person_selling_price, fixed_menu_price, is_custom)
    VALUES ('Kushka Rice & Curry Special', 'Kushka Rice, Chicken Curry, Rumali Roti, and Bread Halwa', 0, 0, false)
    RETURNING id INTO v_menu_id;
  END IF;
  DELETE FROM menu_dishes WHERE menu_id = v_menu_id;
  v_idx := 0;
  FOREACH v_dish_name IN ARRAY ARRAY['Kushka Rice', 'Chicken Curry', 'Rumali Roti', 'Bread Halwa'] LOOP
    SELECT id INTO v_recipe_id FROM recipes WHERE lower(name) = lower(v_dish_name) LIMIT 1;
    IF v_recipe_id IS NOT NULL THEN
      INSERT INTO menu_dishes (menu_id, recipe_id, portion_multiplier, sort_order)
      VALUES (v_menu_id, v_recipe_id, 1, v_idx);
      v_idx := v_idx + 1;
    END IF;
  END LOOP;

  -- 6. Grand Non-Veg Banquet (All 10 Dishes)
  SELECT id INTO v_menu_id FROM menus WHERE lower(name) = lower('Grand Non-Veg Banquet') LIMIT 1;
  IF v_menu_id IS NULL THEN
    INSERT INTO menus (name, description, per_person_selling_price, fixed_menu_price, is_custom)
    VALUES ('Grand Non-Veg Banquet', 'Complete 10-dish spread including Biryanis, Bagara, Kushka, Curries, Fry, Rumali Roti, and Bread Halwa', 0, 0, false)
    RETURNING id INTO v_menu_id;
  END IF;
  DELETE FROM menu_dishes WHERE menu_id = v_menu_id;
  v_idx := 0;
  FOREACH v_dish_name IN ARRAY ARRAY[
    'Chicken Biryani', 'Mutton Biryani', 'Bagara Rice', 'Kushka Rice',
    'Butter Chicken', 'Chicken Fry', 'Chicken Curry', 'Mutton Curry',
    'Rumali Roti', 'Bread Halwa'
  ] LOOP
    SELECT id INTO v_recipe_id FROM recipes WHERE lower(name) = lower(v_dish_name) LIMIT 1;
    IF v_recipe_id IS NOT NULL THEN
      INSERT INTO menu_dishes (menu_id, recipe_id, portion_multiplier, sort_order)
      VALUES (v_menu_id, v_recipe_id, 1, v_idx);
      v_idx := v_idx + 1;
    END IF;
  END LOOP;
END $$;
