-- MOIN EVENTS — Migration 0007
-- Seed 10 authentic catering recipes and 63 inventory items
-- Idempotent: safe to run multiple times without creating duplicates.
-- Note: Bulk batch quantities are stored at base_servings = 300 (adjustable in Catering & Menus).

DO $$
DECLARE
  v_cat_id uuid;
  v_item_id uuid;
  v_recipe_id uuid;
BEGIN
  -- Item #5: Chicken Bralier
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Meat and Poultry' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Chicken Bralier')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Chicken Bralier', 'kg', 0, 0, 'Recipe catalog Item_Id: 5');
  END IF;

  -- Item #8: Allam
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Vegetables' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Allam')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Allam', 'kg', 0, 0, 'Recipe catalog Item_Id: 8');
  END IF;

  -- Item #9: Vellulli
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Vegetables' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Vellulli')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Vellulli', 'kg', 0, 0, 'Recipe catalog Item_Id: 9');
  END IF;

  -- Item #10: Ghee
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Dairy' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Ghee')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Ghee', 'kg', 0, 0, 'Recipe catalog Item_Id: 10');
  END IF;

  -- Item #11: Oil
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Cooking Ingredients' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Oil')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Oil', 'kg', 0, 0, 'Recipe catalog Item_Id: 11');
  END IF;

  -- Item #13: Geedipappu
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Geedipappu')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Geedipappu', 'kg', 0, 0, 'Recipe catalog Item_Id: 13');
  END IF;

  -- Item #19: Pasupu
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Spices' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Pasupu')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Pasupu', 'kg', 0, 0, 'Recipe catalog Item_Id: 19');
  END IF;

  -- Item #20: Kaaram
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Spices' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Kaaram')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Kaaram', 'kg', 0, 0, 'Recipe catalog Item_Id: 20');
  END IF;

  -- Item #22: Ullipaayalu
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Vegetables' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Ullipaayalu')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Ullipaayalu', 'kg', 0, 0, 'Recipe catalog Item_Id: 22');
  END IF;

  -- Item #23: Venigar Bottle
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Cooking Ingredients' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Venigar Bottle')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Venigar Bottle', 'l', 0, 0, 'Recipe catalog Item_Id: 23');
  END IF;

  -- Item #24: Green Chilli Sos
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Cooking Ingredients' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Green Chilli Sos')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Green Chilli Sos', 'l', 0, 0, 'Recipe catalog Item_Id: 24');
  END IF;

  -- Item #25: Tamata Sos
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Cooking Ingredients' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Tamata Sos')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Tamata Sos', 'l', 0, 0, 'Recipe catalog Item_Id: 25');
  END IF;

  -- Item #26: Soya Sos
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Cooking Ingredients' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Soya Sos')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Soya Sos', 'l', 0, 0, 'Recipe catalog Item_Id: 26');
  END IF;

  -- Item #30: KasthuriMethi Aaku
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Spices' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('KasthuriMethi Aaku')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'KasthuriMethi Aaku', 'kg', 0, 0, 'Recipe catalog Item_Id: 30');
  END IF;

  -- Item #31: White Pepper
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Spices' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('White Pepper')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'White Pepper', 'kg', 0, 0, 'Recipe catalog Item_Id: 31');
  END IF;

  -- Item #32: Black Pepper
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Spices' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Black Pepper')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Black Pepper', 'kg', 0, 0, 'Recipe catalog Item_Id: 32');
  END IF;

  -- Item #33: Salt
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Cooking Ingredients' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Salt')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Salt', 'kg', 0, 0, 'Recipe catalog Item_Id: 33');
  END IF;

  -- Item #34: Orange and Red Colour
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Cooking Ingredients' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Orange and Red Colour')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Orange and Red Colour', 'kg', 0, 0, 'Recipe catalog Item_Id: 34');
  END IF;

  -- Item #35: Chicken Tandoori Masala
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Spices' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Chicken Tandoori Masala')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Chicken Tandoori Masala', 'kg', 0, 0, 'Recipe catalog Item_Id: 35');
  END IF;

  -- Item #36: Chat Masala
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Spices' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Chat Masala')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Chat Masala', 'kg', 0, 0, 'Recipe catalog Item_Id: 36');
  END IF;

  -- Item #39: Gasagasalu
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Spices' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Gasagasalu')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Gasagasalu', 'kg', 0, 0, 'Recipe catalog Item_Id: 39');
  END IF;

  -- Item #40: Shazeera
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Spices' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Shazeera')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Shazeera', 'kg', 0, 0, 'Recipe catalog Item_Id: 40');
  END IF;

  -- Item #47: Baadam
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Baadam')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Baadam', 'kg', 0, 0, 'Recipe catalog Item_Id: 47');
  END IF;

  -- Item #53: Pucchhapappu
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Pucchhapappu')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Pucchhapappu', 'kg', 0, 0, 'Recipe catalog Item_Id: 53');
  END IF;

  -- Item #62: Jilakarra Powder
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Spices' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Jilakarra Powder')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Jilakarra Powder', 'kg', 0, 0, 'Recipe catalog Item_Id: 62');
  END IF;

  -- Item #68: Aanasaa Puvvu
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Spices' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Aanasaa Puvvu')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Aanasaa Puvvu', 'kg', 0, 0, 'Recipe catalog Item_Id: 68');
  END IF;

  -- Item #73: Dhaniya Powder
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Spices' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Dhaniya Powder')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Dhaniya Powder', 'kg', 0, 0, 'Recipe catalog Item_Id: 73');
  END IF;

  -- Item #91: Kotthimeera Kattalu
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Vegetables' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Kotthimeera Kattalu')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Kotthimeera Kattalu', 'pcs', 0, 0, 'Recipe catalog Item_Id: 91');
  END IF;

  -- Item #92: Podina Kattalu
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Vegetables' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Podina Kattalu')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Podina Kattalu', 'pcs', 0, 0, 'Recipe catalog Item_Id: 92');
  END IF;

  -- Item #105: Karivepaku
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Vegetables' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Karivepaku')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Karivepaku', 'kg', 0, 0, 'Recipe catalog Item_Id: 105');
  END IF;

  -- Item #111: Vijaya Cream
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Dairy' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Vijaya Cream')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Vijaya Cream', 'l', 0, 0, 'Recipe catalog Item_Id: 111');
  END IF;

  -- Item #112: Vijaya Butter
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Dairy' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Vijaya Butter')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Vijaya Butter', 'kg', 0, 0, 'Recipe catalog Item_Id: 112');
  END IF;

  -- Item #28: Corn Flour
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Corn Flour')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Corn Flour', 'kg', 0, 0, 'Recipe catalog Item_Id: 28');
  END IF;

  -- Item #1: Basmathi Rice
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Basmathi Rice')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Basmathi Rice', 'kg', 0, 0, 'Recipe catalog Item_Id: 1');
  END IF;

  -- Item #12: Mithai Rangu
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Cooking Ingredients' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Mithai Rangu')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Mithai Rangu', 'kg', 0, 0, 'Recipe catalog Item_Id: 12');
  END IF;

  -- Item #14: DalsinChekka
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Spices' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('DalsinChekka')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'DalsinChekka', 'kg', 0, 0, 'Recipe catalog Item_Id: 14');
  END IF;

  -- Item #15: Yaalukalu
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Spices' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Yaalukalu')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Yaalukalu', 'kg', 0, 0, 'Recipe catalog Item_Id: 15');
  END IF;

  -- Item #16: Lavangaalu
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Spices' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Lavangaalu')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Lavangaalu', 'kg', 0, 0, 'Recipe catalog Item_Id: 16');
  END IF;

  -- Item #17: Pacchhi SanagaPappu
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Pacchhi SanagaPappu')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Pacchhi SanagaPappu', 'kg', 0, 0, 'Recipe catalog Item_Id: 17');
  END IF;

  -- Item #18: ChinthaPandu
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Cooking Ingredients' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('ChinthaPandu')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'ChinthaPandu', 'kg', 0, 0, 'Recipe catalog Item_Id: 18');
  END IF;

  -- Item #21: Kalluppu
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Cooking Ingredients' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Kalluppu')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Kalluppu', 'kg', 0, 0, 'Recipe catalog Item_Id: 21');
  END IF;

  -- Item #93: Sorakai
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Vegetables' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Sorakai')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Sorakai', 'pcs', 0, 0, 'Recipe catalog Item_Id: 93');
  END IF;

  -- Item #94: Tomata
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Vegetables' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Tomata')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Tomata', 'kg', 0, 0, 'Recipe catalog Item_Id: 94');
  END IF;

  -- Item #95: PacchiMirchi
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Vegetables' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('PacchiMirchi')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'PacchiMirchi', 'kg', 0, 0, 'Recipe catalog Item_Id: 95');
  END IF;

  -- Item #96: Vankailu
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Vegetables' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Vankailu')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Vankailu', 'kg', 0, 0, 'Recipe catalog Item_Id: 96');
  END IF;

  -- Item #99: Nimmakailu
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Vegetables' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Nimmakailu')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Nimmakailu', 'pcs', 0, 0, 'Recipe catalog Item_Id: 99');
  END IF;

  -- Item #101: Gongoora Aaku
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Vegetables' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Gongoora Aaku')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Gongoora Aaku', 'kg', 0, 0, 'Recipe catalog Item_Id: 101');
  END IF;

  -- Item #108: Curd
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Dairy' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Curd')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Curd', 'kg', 0, 0, 'Recipe catalog Item_Id: 108');
  END IF;

  -- Item #109: Milk
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Dairy' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Milk')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Milk', 'l', 0, 0, 'Recipe catalog Item_Id: 109');
  END IF;

  -- Item #2: Kurnoolsona Rice
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Kurnoolsona Rice')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Kurnoolsona Rice', 'kg', 0, 0, 'Recipe catalog Item_Id: 2');
  END IF;

  -- Item #56: Kobbarikailu
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Vegetables' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Kobbarikailu')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Kobbarikailu', 'pcs', 0, 0, 'Recipe catalog Item_Id: 56');
  END IF;

  -- Item #115: GeediNuka
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('GeediNuka')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'GeediNuka', 'kg', 0, 0, 'Recipe catalog Item_Id: 115');
  END IF;

  -- Item #3: Mutton
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Meat and Poultry' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Mutton')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Mutton', 'kg', 0, 0, 'Recipe catalog Item_Id: 3');
  END IF;

  -- Item #37: Mutton Masala
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Spices' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Mutton Masala')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Mutton Masala', 'kg', 0, 0, 'Recipe catalog Item_Id: 37');
  END IF;

  -- Item #79: Navarang Bread
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Navarang Bread')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Navarang Bread', 'pcs', 0, 0, 'Recipe catalog Item_Id: 79');
  END IF;

  -- Item #80: Sugar
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Sugar')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Sugar', 'kg', 0, 0, 'Recipe catalog Item_Id: 80');
  END IF;

  -- Item #81: Kissmiss
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Kissmiss')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Kissmiss', 'kg', 0, 0, 'Recipe catalog Item_Id: 81');
  END IF;

  -- Item #110: Pikka Kova
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Dairy' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Pikka Kova')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Pikka Kova', 'kg', 0, 0, 'Recipe catalog Item_Id: 110');
  END IF;

  -- Item #41: Maida
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Maida')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Maida', 'kg', 0, 0, 'Recipe catalog Item_Id: 41');
  END IF;

  -- Item #42: Salad Oil
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Cooking Ingredients' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Salad Oil')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Salad Oil', 'l', 0, 0, 'Recipe catalog Item_Id: 42');
  END IF;

  -- Item #43: Milk Maid dabba
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Dairy' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Milk Maid dabba')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Milk Maid dabba', 'l', 0, 0, 'Recipe catalog Item_Id: 43');
  END IF;

  -- Item #44: Eggs
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Meat and Poultry' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Eggs')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Eggs', 'pcs', 0, 0, 'Recipe catalog Item_Id: 44');
  END IF;

  -- Item #113: Sain Cloath
  SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'General Event Supplies' LIMIT 1;
  IF v_cat_id IS NULL THEN
    SELECT id INTO v_cat_id FROM inventory_categories WHERE name = 'Groceries' LIMIT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM inventory_items WHERE lower(name) = lower('Sain Cloath')) THEN
    INSERT INTO inventory_items (category_id, name, default_unit, min_stock_threshold, unit_cost, notes)
    VALUES (v_cat_id, 'Sain Cloath', 'pcs', 0, 0, 'Recipe catalog Item_Id: 113');
  END IF;

  -- Recipe #1: Butter Chicken
  SELECT id INTO v_recipe_id FROM recipes WHERE lower(name) = lower('Butter Chicken') LIMIT 1;
  IF v_recipe_id IS NULL THEN
    INSERT INTO recipes (name, category, base_servings, yield_factor, prep_notes)
    VALUES ('Butter Chicken', 'Main Course', 300, 1.000, 'Imported batch recipe R_id: 1 (bulk batch ~300 servings)')
    RETURNING id INTO v_recipe_id;
  END IF;

  DELETE FROM recipe_ingredients WHERE recipe_id = v_recipe_id;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Chicken Bralier') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 30, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Allam') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.5, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Vellulli') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.25, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Ghee') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.25, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Oil') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Geedipappu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.5, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Pasupu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.05, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Kaaram') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.25, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Ullipaayalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 2, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Venigar Bottle') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'l');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Green Chilli Sos') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'l');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Tamata Sos') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'l');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Soya Sos') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.5, 'l');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('KasthuriMethi Aaku') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('White Pepper') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Black Pepper') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Salt') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.5, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Orange and Red Colour') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.01, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Chicken Tandoori Masala') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Chat Masala') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.05, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Gasagasalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.2, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Shazeera') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.005, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Baadam') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.25, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Pucchhapappu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.25, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Jilakarra Powder') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.05, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Aanasaa Puvvu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.005, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Dhaniya Powder') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Kotthimeera Kattalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'pcs');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Podina Kattalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'pcs');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Karivepaku') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.05, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Vijaya Cream') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'l');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Vijaya Butter') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.5, 'kg');
  END IF;

  -- Recipe #2: Chicken Fry
  SELECT id INTO v_recipe_id FROM recipes WHERE lower(name) = lower('Chicken Fry') LIMIT 1;
  IF v_recipe_id IS NULL THEN
    INSERT INTO recipes (name, category, base_servings, yield_factor, prep_notes)
    VALUES ('Chicken Fry', 'Starters / Fry', 300, 1.000, 'Imported batch recipe R_id: 2 (bulk batch ~300 servings)')
    RETURNING id INTO v_recipe_id;
  END IF;

  DELETE FROM recipe_ingredients WHERE recipe_id = v_recipe_id;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Chicken Bralier') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 25, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Allam') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.5, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Vellulli') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.25, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Oil') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 7, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Venigar Bottle') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'l');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Kaaram') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.5, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Green Chilli Sos') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'l');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Corn Flour') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('KasthuriMethi Aaku') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.05, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('White Pepper') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Black Pepper') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Salt') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.5, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Orange and Red Colour') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.01, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Chicken Tandoori Masala') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Chat Masala') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.05, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Shazeera') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.005, 'kg');
  END IF;

  -- Recipe #3: Chicken Biryani
  SELECT id INTO v_recipe_id FROM recipes WHERE lower(name) = lower('Chicken Biryani') LIMIT 1;
  IF v_recipe_id IS NULL THEN
    INSERT INTO recipes (name, category, base_servings, yield_factor, prep_notes)
    VALUES ('Chicken Biryani', 'Rice & Biryani', 300, 1.000, 'Imported batch recipe R_id: 3 (bulk batch ~300 servings)')
    RETURNING id INTO v_recipe_id;
  END IF;

  DELETE FROM recipe_ingredients WHERE recipe_id = v_recipe_id;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Basmathi Rice') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 40, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Chicken Bralier') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 40, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Allam') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 6, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Vellulli') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 3, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Ghee') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 2, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Oil') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 8, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Mithai Rangu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.05, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Geedipappu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('DalsinChekka') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Yaalukalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Lavangaalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.05, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Pacchhi SanagaPappu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 5, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('ChinthaPandu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.5, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Pasupu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.05, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Kaaram') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.5, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Kalluppu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 4, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Ullipaayalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 8, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Venigar Bottle') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'l');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Shazeera') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Dhaniya Powder') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Kotthimeera Kattalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 8, 'pcs');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Podina Kattalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 8, 'pcs');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Sorakai') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 4, 'pcs');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Tomata') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 8, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('PacchiMirchi') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Vankailu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 2, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Nimmakailu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 12, 'pcs');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Gongoora Aaku') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 4, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Curd') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 20, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Milk') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 4, 'l');
  END IF;

  -- Recipe #4: Bagara Rice
  SELECT id INTO v_recipe_id FROM recipes WHERE lower(name) = lower('Bagara Rice') LIMIT 1;
  IF v_recipe_id IS NULL THEN
    INSERT INTO recipes (name, category, base_servings, yield_factor, prep_notes)
    VALUES ('Bagara Rice', 'Rice & Biryani', 300, 1.000, 'Imported batch recipe R_id: 4 (bulk batch ~300 servings)')
    RETURNING id INTO v_recipe_id;
  END IF;

  DELETE FROM recipe_ingredients WHERE recipe_id = v_recipe_id;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Basmathi Rice') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 20, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Kurnoolsona Rice') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 20, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Allam') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 5, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Vellulli') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 2.5, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Ghee') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 2, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Oil') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 8, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Mithai Rangu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.05, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Geedipappu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('DalsinChekka') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Yaalukalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Lavangaalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.05, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Pacchhi SanagaPappu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 4, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('ChinthaPandu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.4, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Pasupu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Kaaram') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.5, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Kalluppu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 4, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Ullipaayalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 8, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Dhaniya Powder') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Kotthimeera Kattalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 8, 'pcs');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Podina Kattalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 8, 'pcs');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Sorakai') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 4, 'pcs');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Tomata') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 8, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('PacchiMirchi') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Vankailu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 2, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Gongoora Aaku') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 4, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Curd') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 20, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Milk') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 4, 'l');
  END IF;

  -- Recipe #5: Chicken Curry
  SELECT id INTO v_recipe_id FROM recipes WHERE lower(name) = lower('Chicken Curry') LIMIT 1;
  IF v_recipe_id IS NULL THEN
    INSERT INTO recipes (name, category, base_servings, yield_factor, prep_notes)
    VALUES ('Chicken Curry', 'Main Course', 300, 1.000, 'Imported batch recipe R_id: 5 (bulk batch ~300 servings)')
    RETURNING id INTO v_recipe_id;
  END IF;

  DELETE FROM recipe_ingredients WHERE recipe_id = v_recipe_id;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Chicken Bralier') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 25, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Allam') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Vellulli') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.5, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Oil') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Pasupu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.05, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Kaaram') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.25, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Ullipaayalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 2, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Venigar Bottle') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'l');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Salt') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.5, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Orange and Red Colour') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.005, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Chicken Tandoori Masala') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Gasagasalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Shazeera') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.005, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Baadam') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Pucchhapappu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Kobbarikailu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 2, 'pcs');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Kotthimeera Kattalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'pcs');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Podina Kattalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'pcs');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('PacchiMirchi') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.25, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('GeediNuka') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.15, 'kg');
  END IF;

  -- Recipe #6: Mutton Curry
  SELECT id INTO v_recipe_id FROM recipes WHERE lower(name) = lower('Mutton Curry') LIMIT 1;
  IF v_recipe_id IS NULL THEN
    INSERT INTO recipes (name, category, base_servings, yield_factor, prep_notes)
    VALUES ('Mutton Curry', 'Main Course', 300, 1.000, 'Imported batch recipe R_id: 6 (bulk batch ~300 servings)')
    RETURNING id INTO v_recipe_id;
  END IF;

  DELETE FROM recipe_ingredients WHERE recipe_id = v_recipe_id;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Mutton') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 25, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Allam') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Vellulli') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.5, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Oil') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Geedipappu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Pasupu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.05, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Kaaram') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.25, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Ullipaayalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 2, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Salt') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.5, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Orange and Red Colour') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.005, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Mutton Masala') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Gasagasalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Shazeera') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.005, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Baadam') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Kobbarikailu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 2, 'pcs');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Kotthimeera Kattalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'pcs');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Podina Kattalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'pcs');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('PacchiMirchi') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.25, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('GeediNuka') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.15, 'kg');
  END IF;

  -- Recipe #7: Mutton Biryani
  SELECT id INTO v_recipe_id FROM recipes WHERE lower(name) = lower('Mutton Biryani') LIMIT 1;
  IF v_recipe_id IS NULL THEN
    INSERT INTO recipes (name, category, base_servings, yield_factor, prep_notes)
    VALUES ('Mutton Biryani', 'Rice & Biryani', 300, 1.000, 'Imported batch recipe R_id: 7 (bulk batch ~300 servings)')
    RETURNING id INTO v_recipe_id;
  END IF;

  DELETE FROM recipe_ingredients WHERE recipe_id = v_recipe_id;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Basmathi Rice') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 40, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Mutton') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 40, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Allam') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 6, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Vellulli') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 3, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Ghee') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 2, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Oil') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 8, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Mithai Rangu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.05, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Geedipappu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('DalsinChekka') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Yaalukalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Lavangaalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.05, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Pacchhi SanagaPappu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 5, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('ChinthaPandu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.5, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Pasupu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.05, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Kaaram') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.5, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Kalluppu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 4, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Ullipaayalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 8, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Dhaniya Powder') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Kotthimeera Kattalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 8, 'pcs');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Podina Kattalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 8, 'pcs');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Sorakai') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 4, 'pcs');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Tomata') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 8, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('PacchiMirchi') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Vankailu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 2, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Nimmakailu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 12, 'pcs');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Gongoora Aaku') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 4, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Curd') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 20, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Milk') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 4, 'l');
  END IF;

  -- Recipe #8: Bread Halwa
  SELECT id INTO v_recipe_id FROM recipes WHERE lower(name) = lower('Bread Halwa') LIMIT 1;
  IF v_recipe_id IS NULL THEN
    INSERT INTO recipes (name, category, base_servings, yield_factor, prep_notes)
    VALUES ('Bread Halwa', 'Desserts', 300, 1.000, 'Imported batch recipe R_id: 8 (bulk batch ~300 servings)')
    RETURNING id INTO v_recipe_id;
  END IF;

  DELETE FROM recipe_ingredients WHERE recipe_id = v_recipe_id;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Oil') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 5, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Mithai Rangu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.05, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Geedipappu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Navarang Bread') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 6, 'pcs');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Sugar') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 6, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Kissmiss') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.3, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Milk') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 6, 'l');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Pikka Kova') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.6, 'kg');
  END IF;

  -- Recipe #9: Rumali Roti
  SELECT id INTO v_recipe_id FROM recipes WHERE lower(name) = lower('Rumali Roti') LIMIT 1;
  IF v_recipe_id IS NULL THEN
    INSERT INTO recipes (name, category, base_servings, yield_factor, prep_notes)
    VALUES ('Rumali Roti', 'Breads', 300, 1.000, 'Imported batch recipe R_id: 9 (bulk batch ~300 servings)')
    RETURNING id INTO v_recipe_id;
  END IF;

  DELETE FROM recipe_ingredients WHERE recipe_id = v_recipe_id;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Ghee') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.25, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Maida') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 10, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Salad Oil') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.4, 'l');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Milk Maid dabba') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.2, 'l');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Eggs') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 2, 'pcs');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Vijaya Butter') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.5, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Sain Cloath') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 3, 'pcs');
  END IF;

  -- Recipe #10: Kushka Rice
  SELECT id INTO v_recipe_id FROM recipes WHERE lower(name) = lower('Kushka Rice') LIMIT 1;
  IF v_recipe_id IS NULL THEN
    INSERT INTO recipes (name, category, base_servings, yield_factor, prep_notes)
    VALUES ('Kushka Rice', 'Rice & Biryani', 300, 1.000, 'Imported batch recipe R_id: 10 (bulk batch ~300 servings)')
    RETURNING id INTO v_recipe_id;
  END IF;

  DELETE FROM recipe_ingredients WHERE recipe_id = v_recipe_id;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Basmathi Rice') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 40, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Allam') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 5, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Vellulli') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 2.5, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Ghee') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 2, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Oil') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 8, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Mithai Rangu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.05, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Geedipappu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('DalsinChekka') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Yaalukalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Lavangaalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.05, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Pacchhi SanagaPappu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 4, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('ChinthaPandu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.4, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Pasupu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Kaaram') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.5, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Kalluppu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 4, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Ullipaayalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 8, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Dhaniya Powder') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 0.1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Kotthimeera Kattalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 8, 'pcs');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Podina Kattalu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 8, 'pcs');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Sorakai') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 4, 'pcs');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Tomata') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 8, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('PacchiMirchi') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 1, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Vankailu') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 2, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Gongoora Aaku') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 4, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Curd') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 20, 'kg');
  END IF;
  SELECT id INTO v_item_id FROM inventory_items WHERE lower(name) = lower('Milk') LIMIT 1;
  IF v_item_id IS NOT NULL THEN
    INSERT INTO recipe_ingredients (recipe_id, inventory_item_id, quantity_per_base, unit)
    VALUES (v_recipe_id, v_item_id, 4, 'l');
  END IF;

END $$;
