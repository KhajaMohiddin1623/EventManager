-- MOIN EVENTS — Migration 0023
-- 1. Add missing per_plate_price column to recipes (fixes "Could not find 'per_plate_price' column" error)
-- 2. Backfill realistic default selling prices on recipes, catalog dishes, and menus currently set to 0
-- 3. Safely rename raw Telugu/transliterated inventory ingredient names to clean proper English names
-- 4. Notify PostgREST to reload schema cache immediately

ALTER TABLE public.recipes
  ADD COLUMN IF NOT EXISTS per_plate_price numeric(12,2) NOT NULL DEFAULT 0 CHECK (per_plate_price >= 0);

-- Backfill realistic default per-plate selling prices where currently 0
UPDATE public.recipes
SET per_plate_price = CASE lower(trim(name))
  WHEN 'butter chicken' THEN 160
  WHEN 'chicken fry' THEN 150
  WHEN 'chicken biryani' THEN 220
  WHEN 'bagara rice' THEN 110
  WHEN 'chicken curry' THEN 140
  WHEN 'mutton curry' THEN 240
  WHEN 'mutton biryani' THEN 280
  WHEN 'bread halwa' THEN 75
  WHEN 'rumali roti' THEN 35
  WHEN 'kushka rice' THEN 95
  ELSE per_plate_price
END
WHERE per_plate_price = 0;

-- Backfill catalog_items selling_price for seeded dishes currently at 0
UPDATE public.catalog_items ci
SET selling_price = r.per_plate_price
FROM public.recipes r
WHERE lower(trim(ci.name)) = lower(trim(r.name))
  AND ci.selling_price = 0
  AND r.per_plate_price > 0;

-- Backfill menus per_person_selling_price where currently 0 (sum of its dish per-plate prices)
UPDATE public.menus m
SET per_person_selling_price = sub.total_price
FROM (
  SELECT md.menu_id, ROUND(SUM(COALESCE(r.per_plate_price, 0) * COALESCE(md.portion_multiplier, 1)), 2) AS total_price
  FROM public.menu_dishes md
  JOIN public.recipes r ON r.id = md.recipe_id
  GROUP BY md.menu_id
) sub
WHERE m.id = sub.menu_id
  AND m.per_person_selling_price = 0
  AND sub.total_price > 0;

-- Safely rename raw transliterated ingredient names to clean proper English names
-- (Skips any rename if the clean target name already exists to avoid unique constraint conflicts)
DO $$
DECLARE
  pair text[];
  renames text[][] := ARRAY[
    ARRAY['basmathi rice', 'Basmati Rice'],
    ARRAY['kurnoolsona rice', 'Sona Masoori Rice'],
    ARRAY['chicken bralier', 'Broiler Chicken'],
    ARRAY['allam', 'Ginger'],
    ARRAY['vellulli', 'Garlic'],
    ARRAY['mithai rangu', 'Sweet Food Colour'],
    ARRAY['geedipappu', 'Cashew Nuts'],
    ARRAY['geedinuka', 'Broken Cashews'],
    ARRAY['dalsinchekka', 'Cinnamon Stick'],
    ARRAY['yaalukalu', 'Green Cardamom'],
    ARRAY['lavangaalu', 'Cloves'],
    ARRAY['pacchhi sanagapappu', 'Chana Dal (Bengal Gram)'],
    ARRAY['chinthapandu', 'Tamarind'],
    ARRAY['pasupu', 'Turmeric Powder'],
    ARRAY['kaaram', 'Red Chilli Powder'],
    ARRAY['kalluppu', 'Rock Salt (Crystal Salt)'],
    ARRAY['ullipaayalu', 'Onions'],
    ARRAY['venigar bottle', 'Vinegar'],
    ARRAY['green chilli sos', 'Green Chilli Sauce'],
    ARRAY['tamata sos', 'Tomato Ketchup'],
    ARRAY['soya sos', 'Soy Sauce'],
    ARRAY['kasthurimethi aaku', 'Dried Fenugreek Leaves (Kasuri Methi)'],
    ARRAY['gasagasalu', 'Poppy Seeds'],
    ARRAY['shazeera', 'Shahi Jeera (Caraway Seeds)'],
    ARRAY['milk maid dabba', 'Condensed Milk (Tin)'],
    ARRAY['baadam', 'Almonds'],
    ARRAY['pucchhapappu', 'Melon Seeds (Magaz)'],
    ARRAY['kobbarikailu', 'Dry Coconut'],
    ARRAY['jilakarra powder', 'Cumin Powder'],
    ARRAY['aanasaa puvvu', 'Star Anise'],
    ARRAY['dhaniya powder', 'Coriander Powder'],
    ARRAY['navarang bread', 'Sweet Bread (Halwa Loaf)'],
    ARRAY['kissmiss', 'Raisins'],
    ARRAY['kotthimeera kattalu', 'Coriander Leaves (Bunch)'],
    ARRAY['podina kattalu', 'Mint Leaves (Bunch)'],
    ARRAY['sorakai', 'Bottle Gourd'],
    ARRAY['tomata', 'Tomatoes'],
    ARRAY['pacchimirchi', 'Green Chillies'],
    ARRAY['vankailu', 'Brinjal (Eggplant)'],
    ARRAY['nimmakailu', 'Lemons'],
    ARRAY['gongoora aaku', 'Gongura (Sorrel Leaves)'],
    ARRAY['karivepaku', 'Curry Leaves'],
    ARRAY['pikka kova', 'Unsweetened Khoya (Mawa)'],
    ARRAY['vijaya cream', 'Fresh Cream'],
    ARRAY['vijaya butter', 'Butter'],
    ARRAY['sain cloath', 'Muslin Cloth']
  ];
BEGIN
  FOREACH pair SLICE 1 IN ARRAY renames LOOP
    IF NOT EXISTS (
      SELECT 1 FROM public.inventory_items WHERE lower(trim(name)) = lower(pair[2])
    ) THEN
      UPDATE public.inventory_items
      SET name = pair[2]
      WHERE lower(trim(name)) = pair[1];
    END IF;
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
