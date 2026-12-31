import { describe, expect, it } from 'vitest';
import type { InventoryItem, Recipe } from '../../types/database';
import {
  matchGeneratedIngredientsToInventory,
  normalizeCourseCategory,
  recommendInventoryIngredientsForDish,
  stripIngredientUnitSuffix,
  suggestDishSpelling,
} from '../recipeGenerator';

function makeInv(id: string, name: string, unit: InventoryItem['default_unit'] = 'g'): InventoryItem {
  return {
    id,
    name,
    category_id: 'cat-1',
    category: { id: 'cat-1', name: 'Kitchen' },
    default_unit: unit,
    current_stock: 10,
    reserved_stock: 0,
    min_stock_threshold: 1,
    unit_cost: 50,
    supplier_name: null,
    storage_location: null,
    is_active: true,
    notes: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
}

const SAMPLE_INVENTORY: InventoryItem[] = [
  makeInv('i-basmati', 'Basmati Rice', 'kg'),
  makeInv('i-sona', 'Sona Masoori Rice', 'kg'),
  makeInv('i-mutton', 'Mutton', 'kg'),
  makeInv('i-chicken', 'Broiler Chicken', 'kg'),
  makeInv('i-egg', 'Eggs', 'pcs'),
  makeInv('i-onion', 'Onions', 'g'),
  makeInv('i-tomato', 'Tomatoes', 'g'),
  makeInv('i-oil', 'Cooking Oil', 'ml'),
  makeInv('i-ghee', 'Ghee (Clarified Butter)', 'g'),
  makeInv('i-ginger', 'Ginger', 'g'),
  makeInv('i-garlic', 'Garlic', 'g'),
  makeInv('i-chilli', 'Red Chilli Powder', 'g'),
  makeInv('i-turmeric', 'Turmeric Powder', 'g'),
  makeInv('i-coriander-pow', 'Coriander Powder', 'g'),
  makeInv('i-cumin', 'Cumin Powder', 'g'),
  makeInv('i-mutton-masala', 'Mutton Masala', 'g'),
  makeInv('i-curd', 'Curd (Yogurt)', 'g'),
  makeInv('i-mint', 'Mint Leaves (Bunch)', 'pcs'),
  makeInv('i-coriander-leaf', 'Coriander Leaves (Bunch)', 'pcs'),
  makeInv('i-cardamom', 'Green Cardamom', 'pcs'),
  makeInv('i-cinnamon', 'Cinnamon Stick', 'g'),
  makeInv('i-cloves', 'Cloves', 'g'),
  makeInv('i-shahi', 'Shahi Jeera (Caraway Seeds)', 'g'),
  makeInv('i-brinjal', 'Brinjal (Eggplant)', 'kg'),
  makeInv('i-tamarind', 'Tamarind', 'g'),
  makeInv('i-coconut', 'Dry Coconut', 'g'),
  makeInv('i-poppy', 'Poppy Seeds', 'g'),
  makeInv('i-melon', 'Melon Seeds (Magaz)', 'g'),
  makeInv('i-cashew', 'Cashew Nuts', 'g'),
  makeInv('i-almond', 'Almonds', 'g'),
  makeInv('i-raisins', 'Raisins', 'g'),
  makeInv('i-milk', 'Milk', 'l'),
  makeInv('i-sugar', 'Sugar', 'g'),
  makeInv('i-cond', 'Condensed Milk (Tin)', 'pcs'),
  makeInv('i-gourd', 'Bottle Gourd', 'g'),
  makeInv('i-khoya', 'Unsweetened Khoya (Mawa)', 'g'),
  makeInv('i-soy', 'Soy Sauce', 'ml'),
  makeInv('i-vinegar', 'Vinegar', 'ml'),
  makeInv('i-gcs', 'Green Chilli Sauce', 'ml'),
  makeInv('i-ketchup', 'Tomato Ketchup', 'ml'),
  makeInv('i-pepper', 'Black Pepper Powder', 'g'),
  makeInv('i-gongura', 'Gongura (Sorrel Leaves)', 'g'),
  makeInv('i-green-chilli', 'Green Chillies', 'g'),
  makeInv('i-curry-leaves', 'Curry Leaves', 'g'),
  makeInv('i-salt', 'Table Salt', 'g'),
];

describe('recommendInventoryIngredientsForDish', () => {
  it('returns only inventory-present items and includes Mutton (never Chicken) for Mutton Curry', () => {
    const res = recommendInventoryIngredientsForDish({
      dishName: 'Mutton Curry',
      baseServings: 100,
      inventoryItems: SAMPLE_INVENTORY,
    });
    const ids = res.recommendations.map((r) => r.item.id);
    const invIds = new Set(SAMPLE_INVENTORY.map((i) => i.id));
    expect(ids.length).toBeGreaterThan(5);
    expect(ids.every((id) => invIds.has(id))).toBe(true);
    expect(ids).toContain('i-mutton');
    expect(ids).toContain('i-mutton-masala');
    expect(ids).not.toContain('i-chicken');
    expect(res.category).toBe('Main Course');
  });

  it('excludes meat from Veg Biryani even if Chicken Biryani exists in saved recipes', () => {
    const chickenBiryani: Recipe = {
      id: 'r-cb',
      name: 'Chicken Biryani',
      category: 'Main Course',
      base_servings: 10,
      yield_factor: 1,
      per_plate_price: 220,
      prep_notes: null,
      image_url: null,
      is_active: true,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
      ingredients: [
        {
          id: 'ri-1',
          recipe_id: 'r-cb',
          inventory_item_id: 'i-chicken',
          quantity_per_base: 1.5,
          unit: 'kg',
          notes: null,
        },
        {
          id: 'ri-2',
          recipe_id: 'r-cb',
          inventory_item_id: 'i-basmati',
          quantity_per_base: 1.2,
          unit: 'kg',
          notes: null,
        },
      ],
    };

    const res = recommendInventoryIngredientsForDish({
      dishName: 'Veg Biryani',
      baseServings: 20,
      inventoryItems: SAMPLE_INVENTORY,
      existingRecipes: [chickenBiryani],
    });
    const ids = res.recommendations.map((r) => r.item.id);
    expect(ids).toContain('i-basmati');
    expect(ids).toContain('i-mint');
    expect(ids).not.toContain('i-chicken');
    expect(ids).not.toContain('i-mutton');
  });

  it('matches Bagara Baingan & Khatta to tangy biryani gravy rather than Bagara Rice', () => {
    const res = recommendInventoryIngredientsForDish({
      dishName: 'Bagara Baingan',
      baseServings: 10,
      inventoryItems: SAMPLE_INVENTORY,
    });
    const ids = res.recommendations.map((r) => r.item.id);
    expect(ids).toContain('i-brinjal');
    expect(ids).toContain('i-tamarind');
    expect(ids).toContain('i-coconut');
    expect(ids).toContain('i-poppy');
    expect(ids).not.toContain('i-basmati');
  });

  it('recommends Indo-Chinese sauces and protein for Chicken Fried Rice', () => {
    const res = recommendInventoryIngredientsForDish({
      dishName: 'Chicken Fried Rice',
      baseServings: 10,
      inventoryItems: SAMPLE_INVENTORY,
    });
    const ids = res.recommendations.map((r) => r.item.id);
    expect(ids).toContain('i-chicken');
    expect(ids).toContain('i-soy');
    expect(ids).toContain('i-vinegar');
    expect(ids).toContain('i-basmati');
    expect(ids).toContain('i-pepper');
  });

  it('recommends dairy, bottle gourd, dry fruits & cardamom for Kaddu Ki Kheer', () => {
    const res = recommendInventoryIngredientsForDish({
      dishName: 'Kaddu Ki Kheer',
      baseServings: 20,
      inventoryItems: SAMPLE_INVENTORY,
    });
    const ids = res.recommendations.map((r) => r.item.id);
    expect(ids).toContain('i-gourd');
    expect(ids).toContain('i-milk');
    expect(ids).toContain('i-cond');
    expect(ids).toContain('i-sugar');
    expect(ids).toContain('i-cashew');
    expect(ids).toContain('i-cardamom');
    expect(res.category).toBe('Dessert');
  });

  it('marks already added items and handles legacy Telugu raw DB names cleanly', () => {
    const legacyInv = [
      makeInv('l-1', 'geedipappu', 'g'),
      makeInv('l-2', 'ullipaayalu', 'g'),
      makeInv('l-3', 'sorakai', 'g'),
    ];
    const res = recommendInventoryIngredientsForDish({
      dishName: 'Kaddu Ki Kheer',
      baseServings: 10,
      inventoryItems: legacyInv,
      alreadyAddedIds: ['l-1'],
    });
    const cashew = res.recommendations.find((r) => r.item.id === 'l-1');
    const gourd = res.recommendations.find((r) => r.item.id === 'l-3');
    expect(cashew?.properName).toBe('Cashew Nuts');
    expect(cashew?.alreadyAdded).toBe(true);
    expect(gourd?.properName).toBe('Bottle Gourd');
    expect(gourd?.alreadyAdded).toBe(false);
  });

  it('avoids false positive matching of "dal" inside unrelated words like "Bridal Special"', () => {
    const res = recommendInventoryIngredientsForDish({
      dishName: 'Bridal Special',
      baseServings: 10,
      inventoryItems: SAMPLE_INVENTORY,
    });
    expect(res.recommendations).toEqual([]);
  });

  it('matches AI-returned ingredient names to inventory and lists unmatched extras separately', () => {
    const { matched, unmatchedNames } = matchGeneratedIngredientsToInventory(
      [
        { name: 'Mutton', quantity: 1.5, unit: 'kg' },
        { name: 'Saffron Strands', quantity: 2, unit: 'g' },
      ],
      SAMPLE_INVENTORY
    );
    expect(matched).toHaveLength(1);
    expect(matched[0].inventory_item_id).toBe('i-mutton');
    expect(unmatchedNames).toEqual(['Saffron Strands (2 g)']);
  });

  it('suggests corrected spellings for common misspelled dish names', () => {
    expect(suggestDishSpelling('chiken bryani')).toBe('Chicken Dum Biryani');
    expect(suggestDishSpelling('duble ka metha')).toBe('Double Ka Meetha');
    expect(suggestDishSpelling('rumali rori')).toBe('Rumali Roti');
    expect(suggestDishSpelling('raitha')).toBe('Raita');
    expect(suggestDishSpelling('Chicken Dum Biryani')).toBeNull();
  });

  it('recommends authentic Vijayawada Gongura Pachadi and Khatta accompaniments', () => {
    const gongura = recommendInventoryIngredientsForDish({
      dishName: 'Gongura Pachadi',
      baseServings: 10,
      inventoryItems: SAMPLE_INVENTORY,
    });
    expect(gongura.category).toBe('Accompaniment');
    expect(gongura.recommendations.map((r) => r.item.id)).toContain('i-gongura');

    const khatta = recommendInventoryIngredientsForDish({
      dishName: 'Khatta',
      baseServings: 10,
      inventoryItems: SAMPLE_INVENTORY,
    });
    expect(khatta.category).toBe('Accompaniment');
    expect(khatta.recommendations.map((r) => r.item.id)).toContain('i-tamarind');
  });

  it('normalizes legacy and AI course labels into dropdown options', () => {
    expect(normalizeCourseCategory('Sweet Dish')).toBe('Dessert');
    expect(normalizeCourseCategory('Biryani & Rice')).toBe('Rice & Biryani');
    expect(normalizeCourseCategory('Roti')).toBe('Breads');
    expect(normalizeCourseCategory('Starter')).toBe('Starter');
  });

  it('strips trailing AI unit suffixes so existing items match cleanly and returns structured missing items', () => {
    expect(stripIngredientUnitSuffix('Red Chilli Powder (kg)')).toBe('Red Chilli Powder');
    expect(
      stripIngredientUnitSuffix('Dried Fenugreek Leaves (Kasuri Methi) (kg)')
    ).toBe('Dried Fenugreek Leaves (Kasuri Methi)');

    const res = matchGeneratedIngredientsToInventory(
      [
        { name: 'Red Chilli Powder (kg)', quantity: 1, unit: 'kg' },
        { name: 'Table Salt (kg)', quantity: 0.8, unit: 'kg' },
        { name: 'Paneer', quantity: 27, unit: 'kg' },
        { name: 'Capsicum', quantity: 5, unit: 'kg' },
      ],
      SAMPLE_INVENTORY
    );
    expect(res.matched.map((m) => m.inventory_item_id)).toEqual(['i-chilli', 'i-salt']);
    expect(res.unmatchedItems).toEqual([
      { name: 'Paneer', quantity: 27, unit: 'kg' },
      { name: 'Capsicum', quantity: 5, unit: 'kg' },
    ]);
  });
});
