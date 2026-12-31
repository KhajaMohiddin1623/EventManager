import type { InventoryItem, InventoryUnit } from '../types/database';
import { getProperIngredientName, matchesIngredientSearch } from './ingredientNames';
import { invokeAiAssistant } from '../services/aiService';

export interface GeneratedRecipeIngredient {
  name: string;
  quantity: number;
  unit: InventoryUnit;
}

export interface GeneratedRecipeDraft {
  category: string;
  suggestedPrice: number;
  prepNotes: string;
  ingredients: GeneratedRecipeIngredient[];
  source: 'ai' | 'preset';
}

interface PresetDishTemplate {
  keywords: string[];
  category: string;
  suggestedPrice: number;
  prepNotes: string;
  /** Quantities defined per 10 servings */
  per10: GeneratedRecipeIngredient[];
}

const PRESET_RECIPES: PresetDishTemplate[] = [
  {
    keywords: ['kheer', 'kaddu ki kheer', 'payasam', 'bottle gourd'],
    category: 'Dessert',
    suggestedPrice: 80,
    prepNotes: 'Simmer milk with grated bottle gourd and soaked rice until thick, sweeten with condensed milk and sugar, finish with ghee-roasted cashews, raisins, and crushed cardamom.',
    per10: [
      { name: 'Milk', quantity: 1.5, unit: 'l' },
      { name: 'Condensed Milk (Tin)', quantity: 1, unit: 'pcs' },
      { name: 'Bottle Gourd', quantity: 500, unit: 'g' },
      { name: 'Sugar', quantity: 350, unit: 'g' },
      { name: 'Sona Masoori Rice', quantity: 100, unit: 'g' },
      { name: 'Ghee (Clarified Butter)', quantity: 100, unit: 'g' },
      { name: 'Cashew Nuts', quantity: 75, unit: 'g' },
      { name: 'Raisins', quantity: 50, unit: 'g' },
      { name: 'Green Cardamom', quantity: 10, unit: 'pcs' },
      { name: 'Unsweetened Khoya (Mawa)', quantity: 150, unit: 'g' },
    ],
  },
  {
    keywords: ['double ka meetha', 'shahi tukda', 'bread halwa'],
    category: 'Dessert',
    suggestedPrice: 85,
    prepNotes: 'Toast/fry bread slices golden in ghee, soak in saffron-cardamom sugar syrup, fold in reduced milk, khoya, and garnish with roasted cashews, almonds, and raisins.',
    per10: [
      { name: 'Sweet Bread (Halwa Loaf)', quantity: 2, unit: 'pcs' },
      { name: 'Milk', quantity: 1.5, unit: 'l' },
      { name: 'Sugar', quantity: 600, unit: 'g' },
      { name: 'Ghee (Clarified Butter)', quantity: 350, unit: 'g' },
      { name: 'Condensed Milk (Tin)', quantity: 0.5, unit: 'pcs' },
      { name: 'Unsweetened Khoya (Mawa)', quantity: 200, unit: 'g' },
      { name: 'Cashew Nuts', quantity: 100, unit: 'g' },
      { name: 'Almonds', quantity: 75, unit: 'g' },
      { name: 'Raisins', quantity: 50, unit: 'g' },
      { name: 'Green Cardamom', quantity: 12, unit: 'pcs' },
    ],
  },
  {
    keywords: ['mutton biryani', 'hyderabadi mutton'],
    category: 'Main Course',
    suggestedPrice: 280,
    prepNotes: 'Marinate mutton with curd, ginger-garlic, spices, mint, and fried onions. Layer with 70% cooked basmati rice, saffron milk, and ghee; seal and dum-cook on low flame.',
    per10: [
      { name: 'Basmati Rice', quantity: 1.2, unit: 'kg' },
      { name: 'Mutton', quantity: 1.5, unit: 'kg' },
      { name: 'Onions', quantity: 800, unit: 'g' },
      { name: 'Curd (Yogurt)', quantity: 400, unit: 'g' },
      { name: 'Cooking Oil', quantity: 300, unit: 'ml' },
      { name: 'Ghee (Clarified Butter)', quantity: 150, unit: 'g' },
      { name: 'Ginger', quantity: 60, unit: 'g' },
      { name: 'Garlic', quantity: 60, unit: 'g' },
      { name: 'Red Chilli Powder', quantity: 35, unit: 'g' },
      { name: 'Mint Leaves (Bunch)', quantity: 2, unit: 'pcs' },
      { name: 'Coriander Leaves (Bunch)', quantity: 2, unit: 'pcs' },
      { name: 'Green Cardamom', quantity: 12, unit: 'pcs' },
      { name: 'Cinnamon Stick', quantity: 20, unit: 'g' },
      { name: 'Cloves', quantity: 10, unit: 'g' },
      { name: 'Shahi Jeera (Caraway Seeds)', quantity: 15, unit: 'g' },
    ],
  },
  {
    keywords: ['chicken biryani', 'dum biryani', 'biryani'],
    category: 'Main Course',
    suggestedPrice: 220,
    prepNotes: 'Marinate chicken with yogurt, fried onions, ginger-garlic paste, herbs, and spices. Layer with parboiled aged basmati rice, drizzle ghee, and dum-cook until fragrant.',
    per10: [
      { name: 'Basmati Rice', quantity: 1.2, unit: 'kg' },
      { name: 'Broiler Chicken', quantity: 1.5, unit: 'kg' },
      { name: 'Onions', quantity: 750, unit: 'g' },
      { name: 'Curd (Yogurt)', quantity: 350, unit: 'g' },
      { name: 'Cooking Oil', quantity: 280, unit: 'ml' },
      { name: 'Ghee (Clarified Butter)', quantity: 120, unit: 'g' },
      { name: 'Ginger', quantity: 55, unit: 'g' },
      { name: 'Garlic', quantity: 55, unit: 'g' },
      { name: 'Red Chilli Powder', quantity: 35, unit: 'g' },
      { name: 'Mint Leaves (Bunch)', quantity: 2, unit: 'pcs' },
      { name: 'Coriander Leaves (Bunch)', quantity: 2, unit: 'pcs' },
      { name: 'Green Cardamom', quantity: 10, unit: 'pcs' },
      { name: 'Cinnamon Stick', quantity: 15, unit: 'g' },
      { name: 'Cloves', quantity: 8, unit: 'g' },
    ],
  },
  {
    keywords: ['chicken 65', 'chicken fry', 'kabab', 'kebab', 'starter'],
    category: 'Starter',
    suggestedPrice: 150,
    prepNotes: 'Marinate chicken pieces with ginger-garlic, chilli powder, corn flour, curd, and curry leaves. Deep fry until crisp and toss with tempered green chillies and garlic.',
    per10: [
      { name: 'Broiler Chicken', quantity: 1.5, unit: 'kg' },
      { name: 'Cooking Oil', quantity: 500, unit: 'ml' },
      { name: 'Corn Flour', quantity: 120, unit: 'g' },
      { name: 'Ginger', quantity: 50, unit: 'g' },
      { name: 'Garlic', quantity: 50, unit: 'g' },
      { name: 'Red Chilli Powder', quantity: 35, unit: 'g' },
      { name: 'Turmeric Powder', quantity: 10, unit: 'g' },
      { name: 'Curd (Yogurt)', quantity: 150, unit: 'g' },
      { name: 'Curry Leaves', quantity: 30, unit: 'g' },
      { name: 'Green Chillies', quantity: 60, unit: 'g' },
      { name: 'Lemons', quantity: 3, unit: 'pcs' },
    ],
  },
  {
    keywords: ['korma', 'butter chicken', 'curry', 'masala', 'salan'],
    category: 'Main Course',
    suggestedPrice: 170,
    prepNotes: 'Sauté onions, ginger-garlic, and whole spices until golden. Blend cashew-tomato-coconut paste, cook down with protein/vegetables, simmer with cream/butter, and finish with kasuri methi.',
    per10: [
      { name: 'Onions', quantity: 600, unit: 'g' },
      { name: 'Tomatoes', quantity: 500, unit: 'g' },
      { name: 'Cooking Oil', quantity: 250, unit: 'ml' },
      { name: 'Butter', quantity: 100, unit: 'g' },
      { name: 'Fresh Cream', quantity: 150, unit: 'ml' },
      { name: 'Cashew Nuts', quantity: 100, unit: 'g' },
      { name: 'Ginger', quantity: 45, unit: 'g' },
      { name: 'Garlic', quantity: 45, unit: 'g' },
      { name: 'Red Chilli Powder', quantity: 30, unit: 'g' },
      { name: 'Turmeric Powder', quantity: 10, unit: 'g' },
      { name: 'Coriander Powder', quantity: 25, unit: 'g' },
      { name: 'Cumin Powder', quantity: 15, unit: 'g' },
      { name: 'Dried Fenugreek Leaves (Kasuri Methi)', quantity: 15, unit: 'g' },
    ],
  },
  {
    keywords: ['bagara', 'pulao', 'rice', 'zeera'],
    category: 'Main Course',
    suggestedPrice: 110,
    prepNotes: 'Temper whole garam masala and shahi jeera in ghee & oil, sauté sliced onions, ginger-garlic, mint, and coriander, add water and soaked rice, and steam until fluffy.',
    per10: [
      { name: 'Basmati Rice', quantity: 1.2, unit: 'kg' },
      { name: 'Onions', quantity: 400, unit: 'g' },
      { name: 'Cooking Oil', quantity: 150, unit: 'ml' },
      { name: 'Ghee (Clarified Butter)', quantity: 100, unit: 'g' },
      { name: 'Ginger', quantity: 35, unit: 'g' },
      { name: 'Garlic', quantity: 35, unit: 'g' },
      { name: 'Mint Leaves (Bunch)', quantity: 1, unit: 'pcs' },
      { name: 'Coriander Leaves (Bunch)', quantity: 1, unit: 'pcs' },
      { name: 'Green Cardamom', quantity: 8, unit: 'pcs' },
      { name: 'Cinnamon Stick', quantity: 10, unit: 'g' },
      { name: 'Cloves', quantity: 6, unit: 'g' },
      { name: 'Shahi Jeera (Caraway Seeds)', quantity: 12, unit: 'g' },
    ],
  },
  {
    keywords: ['roti', 'naan', 'paratha', 'rumali'],
    category: 'Breads',
    suggestedPrice: 35,
    prepNotes: 'Knead soft dough with flour, milk, oil, and a pinch of salt. Rest for 45 minutes, roll thin, and cook on a high-heat tawa/inverted kadai until lightly blistered.',
    per10: [
      { name: 'Refined Wheat Flour (Maida)', quantity: 750, unit: 'g' },
      { name: 'Milk', quantity: 200, unit: 'ml' },
      { name: 'Cooking Oil', quantity: 80, unit: 'ml' },
      { name: 'Table Salt', quantity: 15, unit: 'g' },
      { name: 'Ghee (Clarified Butter)', quantity: 60, unit: 'g' },
    ],
  },
  {
    keywords: ['sweet', 'halwa', 'jamun', 'dessert'],
    category: 'Dessert',
    suggestedPrice: 80,
    prepNotes: 'Prepare aromatic cardamom sugar syrup, slow-cook main base in milk and ghee, enrich with khoya, and garnish with roasted dry fruits.',
    per10: [
      { name: 'Milk', quantity: 1.2, unit: 'l' },
      { name: 'Sugar', quantity: 450, unit: 'g' },
      { name: 'Ghee (Clarified Butter)', quantity: 200, unit: 'g' },
      { name: 'Unsweetened Khoya (Mawa)', quantity: 200, unit: 'g' },
      { name: 'Cashew Nuts', quantity: 80, unit: 'g' },
      { name: 'Raisins', quantity: 50, unit: 'g' },
      { name: 'Green Cardamom', quantity: 10, unit: 'pcs' },
    ],
  },
];

function sanitizeUnit(raw: string): InventoryUnit {
  const u = raw.trim().toLowerCase();
  if (u === 'kg' || u === 'kgs') return 'kg';
  if (u === 'g' || u === 'gm' || u === 'gms' || u === 'grams') return 'g';
  if (u === 'l' || u === 'lt' || u === 'ltr' || u === 'litre' || u === 'liter') return 'l';
  if (u === 'ml') return 'ml';
  if (u === 'pkt' || u === 'packet') return 'pkt';
  if (u === 'box') return 'box';
  if (u === 'tin' || u === 'can') return 'tin';
  if (u === 'set') return 'set';
  return 'pcs';
}

function roundQty(qty: number, unit: InventoryUnit): number {
  if (unit === 'g' || unit === 'ml' || unit === 'pcs') {
    return Math.max(1, Math.round(qty));
  }
  return Math.max(0.1, Math.round(qty * 100) / 100);
}

/**
 * Generates an editable recipe ingredient draft scaled to baseServings.
 * Calls Gemini AI via Supabase Edge Function first; falls back seamlessly to
 * curated Hyderabadi/Indian banquet presets if AI Edge Function isn't configured.
 */
export async function generateRecipeDraft(params: {
  dishName: string;
  baseServings: number;
  category?: string;
  availableInventory: InventoryItem[];
}): Promise<GeneratedRecipeDraft> {
  const servings = Math.max(1, params.baseServings || 10);
  const dish = params.dishName.trim();

  try {
    const raw = await invokeAiAssistant({
      action: 'generate_recipe',
      recipeName: dish,
      guestCount: servings,
      ingredients: params.availableInventory
        .slice(0, 80)
        .map((i) => ({ name: getProperIngredientName(i.name), quantity: 1, unit: i.default_unit })),
    });
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]) as {
        category?: string;
        suggested_price?: number;
        prep_notes?: string;
        ingredients?: Array<{ name?: string; quantity?: number; unit?: string }>;
      };
      if (Array.isArray(parsed.ingredients) && parsed.ingredients.length > 0) {
        return {
          category: parsed.category || params.category || 'Main Course',
          suggestedPrice: Number(parsed.suggested_price) > 0 ? Number(parsed.suggested_price) : 140,
          prepNotes: parsed.prep_notes || '',
          ingredients: parsed.ingredients
            .filter((i) => i?.name && Number(i.quantity) > 0)
            .map((i) => {
              const unit = sanitizeUnit(String(i.unit || 'g'));
              return {
                name: String(i.name).trim(),
                quantity: roundQty(Number(i.quantity), unit),
                unit,
              };
            }),
          source: 'ai',
        };
      }
    }
  } catch {
    // Smoothly fall back to built-in banquet templates
  }

  const lower = dish.toLowerCase();
  const matched =
    PRESET_RECIPES.find((t) => t.keywords.some((kw) => lower.includes(kw))) ??
    PRESET_RECIPES.find((t) => t.keywords.includes('curry'))!;

  const factor = servings / 10;
  return {
    category: matched.category,
    suggestedPrice: matched.suggestedPrice,
    prepNotes: matched.prepNotes,
    ingredients: matched.per10.map((ing) => ({
      name: ing.name,
      quantity: roundQty(ing.quantity * factor, ing.unit),
      unit: ing.unit,
    })),
    source: 'preset',
  };
}

/**
 * Matches generated proper English ingredient names against the user's real inventory items.
 */
export function matchGeneratedIngredientsToInventory(
  generated: GeneratedRecipeIngredient[],
  inventory: InventoryItem[]
): {
  matched: Array<{ inventory_item_id: string; quantity_per_base: number; unit: InventoryUnit }>;
  unmatchedNames: string[];
} {
  const matched: Array<{ inventory_item_id: string; quantity_per_base: number; unit: InventoryUnit }> = [];
  const unmatchedNames: string[] = [];
  const usedIds = new Set<string>();

  for (const ing of generated) {
    const cleanTarget = ing.name.toLowerCase();
    const firstWord = cleanTarget.split(/[\s(]/)[0];

    const found =
      inventory.find((i) => getProperIngredientName(i.name).toLowerCase() === cleanTarget) ??
      inventory.find((i) => matchesIngredientSearch(i.name, cleanTarget)) ??
      inventory.find(
        (i) =>
          firstWord.length >= 4 &&
          (getProperIngredientName(i.name).toLowerCase().includes(firstWord) ||
            i.name.toLowerCase().includes(firstWord))
      );

    if (found && !usedIds.has(found.id)) {
      usedIds.add(found.id);
      matched.push({
        inventory_item_id: found.id,
        quantity_per_base: ing.quantity,
        unit: ing.unit,
      });
    } else if (!found) {
      unmatchedNames.push(`${ing.name} (${ing.quantity} ${ing.unit})`);
    }
  }

  return { matched, unmatchedNames };
}
