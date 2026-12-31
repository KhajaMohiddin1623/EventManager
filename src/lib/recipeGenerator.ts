import type { InventoryItem, InventoryUnit, Recipe } from '../types/database';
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

export type RecommendationReason =
  | 'Matches Dish Name'
  | 'Chef Recommendation'
  | 'From Similar Recipe';

export interface InventoryIngredientRecommendation {
  item: InventoryItem;
  properName: string;
  quantity: number;
  unit: InventoryUnit;
  reason: RecommendationReason;
  detail?: string;
  score: number;
  alreadyAdded: boolean;
}

export interface DishRecommendationResult {
  category: string | null;
  suggestedPrice: number | null;
  prepNotes: string | null;
  profileLabel: string | null;
  recommendations: InventoryIngredientRecommendation[];
}

interface IngredientSpec {
  name: string;
  /** Quantity defined per 10 servings */
  quantity: number;
  unit: InventoryUnit;
  /** Alternative names/aliases to improve matching across user inventories */
  aliases?: string[];
}

interface BaseDishProfile {
  label: string;
  keywords: string[];
  /** Exclude profile if dish name contains any of these words */
  exclude?: string[];
  category: string;
  suggestedPrice: number;
  prepNotes: string;
  /** Optional hero protein/veg fallback only when no explicit protein/veg modifier is named */
  defaultHero?: IngredientSpec[];
  per10: IngredientSpec[];
  /** If true, do not auto-add meat proteins unless explicitly named in dish */
  vegetarianByDefault?: boolean;
}

interface HeroModifierRule {
  keywords: string[];
  /** Stop adding conflicting default hero meats */
  replacesProtein?: boolean;
  label: string;
  per10: IngredientSpec[];
}

const HERO_MODIFIERS: HeroModifierRule[] = [
  {
    keywords: ['mutton', 'gosht', 'lamb', 'goat', 'kheema', 'keema', 'paya', 'nihari'],
    replacesProtein: true,
    label: 'Mutton',
    per10: [{ name: 'Mutton', quantity: 1.5, unit: 'kg', aliases: ['gosht', 'goat meat', 'lamb'] }],
  },
  {
    keywords: ['chicken', 'murgh', 'murg'],
    replacesProtein: true,
    label: 'Chicken',
    per10: [{ name: 'Broiler Chicken', quantity: 1.5, unit: 'kg', aliases: ['chicken', 'chicken bralier', 'broiler'] }],
  },
  {
    keywords: ['egg', 'eggs', 'anda', 'ande', 'guddu'],
    replacesProtein: true,
    label: 'Egg',
    per10: [{ name: 'Eggs', quantity: 20, unit: 'pcs', aliases: ['egg', 'eggs', 'gudlu'] }],
  },
  {
    keywords: ['brinjal', 'baingan', 'bagara baingan', 'eggplant', 'vankai', 'gutti'],
    replacesProtein: true,
    label: 'Brinjal',
    per10: [{ name: 'Brinjal (Eggplant)', quantity: 1, unit: 'kg', aliases: ['vankailu', 'baingan', 'eggplant', 'brinjal'] }],
  },
  {
    keywords: ['gongura', 'gongoora', 'sorrel'],
    label: 'Gongura',
    per10: [{ name: 'Gongura (Sorrel Leaves)', quantity: 500, unit: 'g', aliases: ['gongoora', 'gongura', 'sorrel'] }],
  },
  {
    keywords: ['chana', 'channa', 'chole', 'dal', 'dalcha', 'pappu'],
    replacesProtein: true,
    label: 'Chana Dal',
    per10: [{ name: 'Chana Dal (Bengal Gram)', quantity: 600, unit: 'g', aliases: ['pacchhi sanagapappu', 'chana dal', 'bengal gram'] }],
  },
  {
    keywords: ['kaddu', 'bottle gourd', 'lauki', 'sorakai', 'doodhi'],
    label: 'Bottle Gourd',
    per10: [{ name: 'Bottle Gourd', quantity: 600, unit: 'g', aliases: ['sorakai', 'lauki', 'kaddu'] }],
  },
  {
    keywords: ['veg', 'vegetable', 'paneer', 'gobi', 'mushroom', 'aloo', 'potato'],
    replacesProtein: true,
    label: 'Vegetarian',
    per10: [],
  },
];

const DISH_PROFILES: BaseDishProfile[] = [
  {
    label: 'Kaddu Ki Kheer / Payasam',
    keywords: ['kheer', 'kaddu ki kheer', 'payasam', 'phirni', 'sheer khurma', 'sevai'],
    category: 'Dessert',
    suggestedPrice: 80,
    vegetarianByDefault: true,
    prepNotes: 'Simmer milk with base ingredient and soaked rice until thick, sweeten with condensed milk and sugar, finish with ghee-roasted cashews, almonds, raisins, and crushed cardamom.',
    per10: [
      { name: 'Milk', quantity: 1.5, unit: 'l' },
      { name: 'Condensed Milk (Tin)', quantity: 1, unit: 'pcs', aliases: ['milk maid', 'milkmaid'] },
      { name: 'Sugar', quantity: 350, unit: 'g' },
      { name: 'Sona Masoori Rice', quantity: 100, unit: 'g', aliases: ['rice'] },
      { name: 'Ghee (Clarified Butter)', quantity: 100, unit: 'g', aliases: ['ghee'] },
      { name: 'Cashew Nuts', quantity: 75, unit: 'g', aliases: ['geedipappu', 'kaju'] },
      { name: 'Almonds', quantity: 50, unit: 'g', aliases: ['baadam', 'badam'] },
      { name: 'Raisins', quantity: 50, unit: 'g', aliases: ['kissmiss', 'kishmish'] },
      { name: 'Green Cardamom', quantity: 10, unit: 'pcs', aliases: ['yaalukalu', 'elaichi'] },
      { name: 'Unsweetened Khoya (Mawa)', quantity: 150, unit: 'g', aliases: ['pikka kova', 'khoya', 'mawa'] },
    ],
  },
  {
    label: 'Double Ka Meetha / Bread Halwa',
    keywords: ['double ka meetha', 'shahi tukda', 'bread halwa', 'bread ka meetha'],
    category: 'Dessert',
    suggestedPrice: 85,
    vegetarianByDefault: true,
    prepNotes: 'Toast/fry sweet bread golden in ghee, soak in saffron-cardamom sugar syrup, fold in reduced milk and khoya, and garnish with roasted cashews, almonds, and raisins.',
    per10: [
      { name: 'Sweet Bread (Halwa Loaf)', quantity: 2, unit: 'pcs', aliases: ['navarang bread', 'bread'] },
      { name: 'Milk', quantity: 1.5, unit: 'l' },
      { name: 'Sugar', quantity: 600, unit: 'g' },
      { name: 'Ghee (Clarified Butter)', quantity: 350, unit: 'g' },
      { name: 'Condensed Milk (Tin)', quantity: 0.5, unit: 'pcs', aliases: ['milk maid'] },
      { name: 'Unsweetened Khoya (Mawa)', quantity: 200, unit: 'g', aliases: ['pikka kova', 'khoya'] },
      { name: 'Cashew Nuts', quantity: 100, unit: 'g', aliases: ['geedipappu'] },
      { name: 'Almonds', quantity: 75, unit: 'g', aliases: ['baadam'] },
      { name: 'Raisins', quantity: 50, unit: 'g', aliases: ['kissmiss'] },
      { name: 'Green Cardamom', quantity: 12, unit: 'pcs', aliases: ['yaalukalu'] },
      { name: 'Sweet Food Colour', quantity: 5, unit: 'g', aliases: ['mithai rangu'] },
    ],
  },
  {
    label: 'Royal Dessert / Sweet / Halwa',
    keywords: ['sweet', 'halwa', 'jamun', 'gulab', 'dessert', 'meetha', 'barfi', 'burfi', 'laddu', 'ladoo'],
    category: 'Dessert',
    suggestedPrice: 80,
    vegetarianByDefault: true,
    prepNotes: 'Prepare aromatic cardamom sugar syrup, slow-cook main base in milk and ghee, enrich with khoya and condensed milk, and garnish with roasted dry fruits.',
    per10: [
      { name: 'Milk', quantity: 1.2, unit: 'l' },
      { name: 'Sugar', quantity: 450, unit: 'g' },
      { name: 'Ghee (Clarified Butter)', quantity: 200, unit: 'g' },
      { name: 'Unsweetened Khoya (Mawa)', quantity: 200, unit: 'g', aliases: ['pikka kova', 'khoya'] },
      { name: 'Condensed Milk (Tin)', quantity: 0.5, unit: 'pcs', aliases: ['milk maid'] },
      { name: 'Refined Wheat Flour (Maida)', quantity: 120, unit: 'g', aliases: ['maida'] },
      { name: 'Cashew Nuts', quantity: 80, unit: 'g', aliases: ['geedipappu'] },
      { name: 'Almonds', quantity: 50, unit: 'g', aliases: ['baadam'] },
      { name: 'Raisins', quantity: 50, unit: 'g', aliases: ['kissmiss'] },
      { name: 'Green Cardamom', quantity: 10, unit: 'pcs', aliases: ['yaalukalu'] },
    ],
  },
  {
    label: 'Indo-Chinese Fried Rice / Noodles',
    keywords: ['fried rice', 'schezwan rice', 'noodles', 'chowmein', 'hakka'],
    category: 'Main Course',
    suggestedPrice: 130,
    prepNotes: 'Stir-fry minced garlic, ginger, and green chillies on high flame, toss rice with sauces, pepper, and selected protein/vegetables.',
    per10: [
      { name: 'Basmati Rice', quantity: 1.1, unit: 'kg', aliases: ['rice'] },
      { name: 'Cooking Oil', quantity: 200, unit: 'ml' },
      { name: 'Soy Sauce', quantity: 60, unit: 'ml', aliases: ['soya sos'] },
      { name: 'Vinegar', quantity: 40, unit: 'ml', aliases: ['venigar'] },
      { name: 'Green Chilli Sauce', quantity: 60, unit: 'ml', aliases: ['green chilli sos'] },
      { name: 'Tomato Ketchup', quantity: 50, unit: 'ml', aliases: ['tamata sos'] },
      { name: 'Black Pepper Powder', quantity: 20, unit: 'g', aliases: ['black pepper'] },
      { name: 'White Pepper Powder', quantity: 10, unit: 'g', aliases: ['white pepper'] },
      { name: 'Garlic', quantity: 50, unit: 'g', aliases: ['vellulli'] },
      { name: 'Ginger', quantity: 35, unit: 'g', aliases: ['allam'] },
      { name: 'Green Chillies', quantity: 40, unit: 'g', aliases: ['pacchimirchi'] },
      { name: 'Onions', quantity: 350, unit: 'g', aliases: ['ullipaayalu'] },
      { name: 'Table Salt', quantity: 25, unit: 'g', aliases: ['salt'] },
    ],
  },
  {
    label: 'Indo-Chinese Starter / Manchurian / Chilli',
    keywords: ['manchurian', 'chilli chicken', 'chilli paneer', 'chilli gobi', 'dragon chicken', 'lollipop', '65'],
    category: 'Starter',
    suggestedPrice: 155,
    prepNotes: 'Coat pieces with corn flour and flour batter, crisp-fry, and toss in garlic-chilli sauce glaze with vinegar, soy sauce, and black pepper.',
    defaultHero: [{ name: 'Broiler Chicken', quantity: 1.5, unit: 'kg', aliases: ['chicken'] }],
    per10: [
      { name: 'Cooking Oil', quantity: 500, unit: 'ml' },
      { name: 'Corn Flour', quantity: 150, unit: 'g' },
      { name: 'Refined Wheat Flour (Maida)', quantity: 80, unit: 'g', aliases: ['maida'] },
      { name: 'Soy Sauce', quantity: 60, unit: 'ml', aliases: ['soya sos'] },
      { name: 'Green Chilli Sauce', quantity: 75, unit: 'ml', aliases: ['green chilli sos'] },
      { name: 'Tomato Ketchup', quantity: 80, unit: 'ml', aliases: ['tamata sos'] },
      { name: 'Vinegar', quantity: 35, unit: 'ml', aliases: ['venigar'] },
      { name: 'Garlic', quantity: 60, unit: 'g', aliases: ['vellulli'] },
      { name: 'Ginger', quantity: 45, unit: 'g', aliases: ['allam'] },
      { name: 'Green Chillies', quantity: 60, unit: 'g', aliases: ['pacchimirchi'] },
      { name: 'Onions', quantity: 350, unit: 'g', aliases: ['ullipaayalu'] },
      { name: 'Black Pepper Powder', quantity: 15, unit: 'g' },
      { name: 'Red Chilli Powder', quantity: 25, unit: 'g', aliases: ['kaaram'] },
      { name: 'Curry Leaves', quantity: 25, unit: 'g', aliases: ['karivepaku'] },
    ],
  },
  {
    label: 'Tandoori / Tikka / Kebab',
    keywords: ['tandoori', 'tikka', 'kabab', 'kebab', 'reshmi', 'malai', 'angara', 'pahadi'],
    category: 'Starter',
    suggestedPrice: 170,
    prepNotes: 'Marinate overnight in yogurt, tandoori masala, ginger-garlic, red chilli, lemon, and oil. Roast/grill until charred, baste with butter, and finish with chaat masala.',
    defaultHero: [{ name: 'Broiler Chicken', quantity: 1.5, unit: 'kg', aliases: ['chicken'] }],
    per10: [
      { name: 'Curd (Yogurt)', quantity: 300, unit: 'g', aliases: ['curd'] },
      { name: 'Chicken Tandoori Masala', quantity: 60, unit: 'g', aliases: ['tandoori masala'] },
      { name: 'Chaat Masala', quantity: 20, unit: 'g', aliases: ['chat masala'] },
      { name: 'Ginger', quantity: 55, unit: 'g', aliases: ['allam'] },
      { name: 'Garlic', quantity: 55, unit: 'g', aliases: ['vellulli'] },
      { name: 'Red Chilli Powder', quantity: 30, unit: 'g', aliases: ['kaaram'] },
      { name: 'Turmeric Powder', quantity: 10, unit: 'g', aliases: ['pasupu'] },
      { name: 'Lemons', quantity: 4, unit: 'pcs', aliases: ['nimmakailu'] },
      { name: 'Cooking Oil', quantity: 150, unit: 'ml' },
      { name: 'Butter', quantity: 100, unit: 'g', aliases: ['vijaya butter'] },
      { name: 'Coriander Leaves (Bunch)', quantity: 1, unit: 'pcs', aliases: ['kotthimeera'] },
      { name: 'Mint Leaves (Bunch)', quantity: 1, unit: 'pcs', aliases: ['podina'] },
      { name: 'Orange & Red Food Colour', quantity: 5, unit: 'g', aliases: ['colour'] },
    ],
  },
  {
    label: 'Hyderabadi Dum Biryani',
    keywords: ['biryani', 'dum biryani', 'tahari', 'tehri', 'zafrani'],
    category: 'Main Course',
    suggestedPrice: 220,
    prepNotes: 'Marinate base with curd, fried onions, ginger-garlic, whole spices, mint, and coriander. Layer with parboiled aged basmati rice, ghee, and saffron color; seal and dum-cook.',
    defaultHero: [{ name: 'Broiler Chicken', quantity: 1.5, unit: 'kg', aliases: ['chicken'] }],
    per10: [
      { name: 'Basmati Rice', quantity: 1.2, unit: 'kg', aliases: ['basmathi rice'] },
      { name: 'Onions', quantity: 750, unit: 'g', aliases: ['ullipaayalu'] },
      { name: 'Curd (Yogurt)', quantity: 350, unit: 'g', aliases: ['curd'] },
      { name: 'Cooking Oil', quantity: 280, unit: 'ml' },
      { name: 'Ghee (Clarified Butter)', quantity: 120, unit: 'g' },
      { name: 'Ginger', quantity: 55, unit: 'g', aliases: ['allam'] },
      { name: 'Garlic', quantity: 55, unit: 'g', aliases: ['vellulli'] },
      { name: 'Red Chilli Powder', quantity: 35, unit: 'g', aliases: ['kaaram'] },
      { name: 'Turmeric Powder', quantity: 10, unit: 'g', aliases: ['pasupu'] },
      { name: 'Green Chillies', quantity: 50, unit: 'g', aliases: ['pacchimirchi'] },
      { name: 'Mint Leaves (Bunch)', quantity: 2, unit: 'pcs', aliases: ['podina'] },
      { name: 'Coriander Leaves (Bunch)', quantity: 2, unit: 'pcs', aliases: ['kotthimeera'] },
      { name: 'Green Cardamom', quantity: 10, unit: 'pcs', aliases: ['yaalukalu'] },
      { name: 'Cinnamon Stick', quantity: 15, unit: 'g', aliases: ['dalsinchekka'] },
      { name: 'Cloves', quantity: 8, unit: 'g', aliases: ['lavangaalu'] },
      { name: 'Shahi Jeera (Caraway Seeds)', quantity: 12, unit: 'g', aliases: ['shazeera'] },
      { name: 'Star Anise', quantity: 6, unit: 'g', aliases: ['aanasaa puvvu'] },
      { name: 'Lemons', quantity: 3, unit: 'pcs', aliases: ['nimmakailu'] },
      { name: 'Table Salt', quantity: 40, unit: 'g' },
    ],
  },
  {
    label: 'Bagara Rice / Pulao / Kushka',
    keywords: ['bagara', 'pulao', 'pulav', 'kushka', 'zeera rice', 'jeera rice', 'ghee rice', 'plain rice'],
    exclude: ['baingan'],
    category: 'Main Course',
    suggestedPrice: 110,
    vegetarianByDefault: true,
    prepNotes: 'Temper whole garam masala and shahi jeera in ghee & oil, sauté onions, ginger-garlic, mint, and coriander, add water and soaked rice, and steam until fluffy.',
    per10: [
      { name: 'Basmati Rice', quantity: 1.2, unit: 'kg', aliases: ['basmathi rice'] },
      { name: 'Onions', quantity: 400, unit: 'g', aliases: ['ullipaayalu'] },
      { name: 'Cooking Oil', quantity: 150, unit: 'ml' },
      { name: 'Ghee (Clarified Butter)', quantity: 100, unit: 'g' },
      { name: 'Ginger', quantity: 35, unit: 'g', aliases: ['allam'] },
      { name: 'Garlic', quantity: 35, unit: 'g', aliases: ['vellulli'] },
      { name: 'Mint Leaves (Bunch)', quantity: 1, unit: 'pcs', aliases: ['podina'] },
      { name: 'Coriander Leaves (Bunch)', quantity: 1, unit: 'pcs', aliases: ['kotthimeera'] },
      { name: 'Green Cardamom', quantity: 8, unit: 'pcs', aliases: ['yaalukalu'] },
      { name: 'Cinnamon Stick', quantity: 10, unit: 'g', aliases: ['dalsinchekka'] },
      { name: 'Cloves', quantity: 6, unit: 'g', aliases: ['lavangaalu'] },
      { name: 'Shahi Jeera (Caraway Seeds)', quantity: 12, unit: 'g', aliases: ['shazeera'] },
      { name: 'Star Anise', quantity: 4, unit: 'g', aliases: ['aanasaa puvvu'] },
      { name: 'Table Salt', quantity: 30, unit: 'g' },
    ],
  },
  {
    label: 'Hyderabadi Salan (Nut-Sesame Gravy)',
    keywords: ['salan', 'bagara baingan', 'mirchi ka salan', 'katta'],
    category: 'Accompaniment',
    suggestedPrice: 95,
    vegetarianByDefault: true,
    prepNotes: 'Roast dry coconut, poppy seeds, and melon seeds into a rich paste. Temper spices and curry leaves, cook paste with tamarind extract until oil separates, and simmer with main vegetables.',
    per10: [
      { name: 'Dry Coconut', quantity: 200, unit: 'g', aliases: ['kobbarikailu'] },
      { name: 'Poppy Seeds', quantity: 60, unit: 'g', aliases: ['gasagasalu'] },
      { name: 'Melon Seeds (Magaz)', quantity: 60, unit: 'g', aliases: ['pucchhapappu'] },
      { name: 'Cashew Nuts', quantity: 50, unit: 'g', aliases: ['geedipappu'] },
      { name: 'Tamarind', quantity: 150, unit: 'g', aliases: ['chinthapandu'] },
      { name: 'Onions', quantity: 500, unit: 'g', aliases: ['ullipaayalu'] },
      { name: 'Cooking Oil', quantity: 280, unit: 'ml' },
      { name: 'Ginger', quantity: 40, unit: 'g', aliases: ['allam'] },
      { name: 'Garlic', quantity: 40, unit: 'g', aliases: ['vellulli'] },
      { name: 'Red Chilli Powder', quantity: 30, unit: 'g', aliases: ['kaaram'] },
      { name: 'Turmeric Powder', quantity: 12, unit: 'g', aliases: ['pasupu'] },
      { name: 'Coriander Powder', quantity: 25, unit: 'g', aliases: ['dhaniya powder'] },
      { name: 'Cumin Powder', quantity: 15, unit: 'g', aliases: ['jilakarra powder'] },
      { name: 'Curry Leaves', quantity: 30, unit: 'g', aliases: ['karivepaku'] },
      { name: 'Green Chillies', quantity: 120, unit: 'g', aliases: ['pacchimirchi'] },
    ],
  },
  {
    label: 'Crisp Fry / Roast',
    keywords: ['fry', 'roast', 'pepper fry', 'tala hua', 'pakoda', 'pakora'],
    category: 'Starter',
    suggestedPrice: 155,
    prepNotes: 'Marinate pieces with ginger-garlic, turmeric, chilli powder, and pepper. Shallow/deep fry until crisp and toss with caramelized onions, curry leaves, green chillies, and lemon.',
    defaultHero: [{ name: 'Broiler Chicken', quantity: 1.5, unit: 'kg', aliases: ['chicken'] }],
    per10: [
      { name: 'Cooking Oil', quantity: 450, unit: 'ml' },
      { name: 'Onions', quantity: 400, unit: 'g', aliases: ['ullipaayalu'] },
      { name: 'Ginger', quantity: 50, unit: 'g', aliases: ['allam'] },
      { name: 'Garlic', quantity: 50, unit: 'g', aliases: ['vellulli'] },
      { name: 'Red Chilli Powder', quantity: 35, unit: 'g', aliases: ['kaaram'] },
      { name: 'Turmeric Powder', quantity: 12, unit: 'g', aliases: ['pasupu'] },
      { name: 'Black Pepper Powder', quantity: 20, unit: 'g' },
      { name: 'Coriander Powder', quantity: 20, unit: 'g', aliases: ['dhaniya powder'] },
      { name: 'Curry Leaves', quantity: 35, unit: 'g', aliases: ['karivepaku'] },
      { name: 'Green Chillies', quantity: 60, unit: 'g', aliases: ['pacchimirchi'] },
      { name: 'Lemons', quantity: 3, unit: 'pcs', aliases: ['nimmakailu'] },
      { name: 'Corn Flour', quantity: 90, unit: 'g' },
      { name: 'Table Salt', quantity: 25, unit: 'g' },
    ],
  },
  {
    label: 'Rich Creamy Korma / Butter Masala',
    keywords: ['korma', 'kurma', 'butter chicken', 'makhani', 'shahi', 'afghani', 'mughlai', 'pasanda'],
    category: 'Main Course',
    suggestedPrice: 175,
    prepNotes: 'Sauté onions, ginger-garlic, and whole spices. Simmer with silky cashew-melon-tomato paste, yogurt, butter, and fresh cream; finish with crushed kasuri methi.',
    per10: [
      { name: 'Onions', quantity: 600, unit: 'g', aliases: ['ullipaayalu'] },
      { name: 'Tomatoes', quantity: 450, unit: 'g', aliases: ['tomata'] },
      { name: 'Cooking Oil', quantity: 220, unit: 'ml' },
      { name: 'Butter', quantity: 100, unit: 'g', aliases: ['vijaya butter'] },
      { name: 'Fresh Cream', quantity: 150, unit: 'ml', aliases: ['vijaya cream'] },
      { name: 'Cashew Nuts', quantity: 100, unit: 'g', aliases: ['geedipappu'] },
      { name: 'Melon Seeds (Magaz)', quantity: 40, unit: 'g', aliases: ['pucchhapappu'] },
      { name: 'Curd (Yogurt)', quantity: 200, unit: 'g', aliases: ['curd'] },
      { name: 'Ginger', quantity: 50, unit: 'g', aliases: ['allam'] },
      { name: 'Garlic', quantity: 50, unit: 'g', aliases: ['vellulli'] },
      { name: 'Red Chilli Powder', quantity: 28, unit: 'g', aliases: ['kaaram'] },
      { name: 'Turmeric Powder', quantity: 10, unit: 'g', aliases: ['pasupu'] },
      { name: 'Coriander Powder', quantity: 25, unit: 'g', aliases: ['dhaniya powder'] },
      { name: 'Cumin Powder', quantity: 15, unit: 'g', aliases: ['jilakarra powder'] },
      { name: 'Dried Fenugreek Leaves (Kasuri Methi)', quantity: 15, unit: 'g', aliases: ['kasthurimethi'] },
      { name: 'Green Cardamom', quantity: 8, unit: 'pcs', aliases: ['yaalukalu'] },
    ],
  },
  {
    label: 'Haleem / Marag / Slow Stew',
    keywords: ['haleem', 'harees', 'marag', 'paya', 'nihari'],
    category: 'Main Course',
    suggestedPrice: 240,
    prepNotes: 'Slow-cook bone-in meat/mutton with whole spices, ginger-garlic, and onions until tender. Enrich with ghee, dry fruits, fresh mint, coriander, and lemon wedges.',
    defaultHero: [{ name: 'Mutton', quantity: 1.5, unit: 'kg', aliases: ['gosht'] }],
    per10: [
      { name: 'Ghee (Clarified Butter)', quantity: 250, unit: 'g' },
      { name: 'Cooking Oil', quantity: 200, unit: 'ml' },
      { name: 'Onions', quantity: 700, unit: 'g', aliases: ['ullipaayalu'] },
      { name: 'Curd (Yogurt)', quantity: 250, unit: 'g' },
      { name: 'Ginger', quantity: 70, unit: 'g', aliases: ['allam'] },
      { name: 'Garlic', quantity: 70, unit: 'g', aliases: ['vellulli'] },
      { name: 'Cashew Nuts', quantity: 100, unit: 'g', aliases: ['geedipappu'] },
      { name: 'Almonds', quantity: 50, unit: 'g', aliases: ['baadam'] },
      { name: 'Black Pepper Powder', quantity: 20, unit: 'g' },
      { name: 'Shahi Jeera (Caraway Seeds)', quantity: 15, unit: 'g', aliases: ['shazeera'] },
      { name: 'Cinnamon Stick', quantity: 15, unit: 'g', aliases: ['dalsinchekka'] },
      { name: 'Green Cardamom', quantity: 10, unit: 'pcs', aliases: ['yaalukalu'] },
      { name: 'Mint Leaves (Bunch)', quantity: 2, unit: 'pcs', aliases: ['podina'] },
      { name: 'Coriander Leaves (Bunch)', quantity: 2, unit: 'pcs', aliases: ['kotthimeera'] },
      { name: 'Lemons', quantity: 4, unit: 'pcs', aliases: ['nimmakailu'] },
    ],
  },
  {
    label: 'Dal / Dalcha / Lentil Gravy',
    keywords: ['dal', 'dahl', 'dalcha', 'pappu', 'sambar', 'sambhar'],
    category: 'Accompaniment',
    suggestedPrice: 80,
    vegetarianByDefault: true,
    prepNotes: 'Pressure-cook lentils with turmeric, tomatoes, and green chillies; temper with onions, garlic, ginger, curry leaves, and red chilli; finish with tamarind and coriander.',
    per10: [
      { name: 'Chana Dal (Bengal Gram)', quantity: 600, unit: 'g', aliases: ['pacchhi sanagapappu'] },
      { name: 'Tomatoes', quantity: 400, unit: 'g', aliases: ['tomata'] },
      { name: 'Onions', quantity: 350, unit: 'g', aliases: ['ullipaayalu'] },
      { name: 'Tamarind', quantity: 80, unit: 'g', aliases: ['chinthapandu'] },
      { name: 'Cooking Oil', quantity: 150, unit: 'ml' },
      { name: 'Ghee (Clarified Butter)', quantity: 50, unit: 'g' },
      { name: 'Ginger', quantity: 30, unit: 'g', aliases: ['allam'] },
      { name: 'Garlic', quantity: 35, unit: 'g', aliases: ['vellulli'] },
      { name: 'Turmeric Powder', quantity: 12, unit: 'g', aliases: ['pasupu'] },
      { name: 'Red Chilli Powder', quantity: 25, unit: 'g', aliases: ['kaaram'] },
      { name: 'Cumin Powder', quantity: 15, unit: 'g', aliases: ['jilakarra powder'] },
      { name: 'Curry Leaves', quantity: 25, unit: 'g', aliases: ['karivepaku'] },
      { name: 'Coriander Leaves (Bunch)', quantity: 1, unit: 'pcs', aliases: ['kotthimeera'] },
    ],
  },
  {
    label: 'Raita / Yogurt Dip',
    keywords: ['raita', 'dahi', 'burhani', 'yogurt', 'curd chutney'],
    category: 'Accompaniment',
    suggestedPrice: 35,
    vegetarianByDefault: true,
    prepNotes: 'Whisk chilled curd smoothly, fold in finely chopped onions, green chillies, fresh mint, coriander leaves, roasted cumin powder, and salt.',
    per10: [
      { name: 'Curd (Yogurt)', quantity: 1.2, unit: 'kg', aliases: ['curd'] },
      { name: 'Onions', quantity: 250, unit: 'g', aliases: ['ullipaayalu'] },
      { name: 'Tomatoes', quantity: 200, unit: 'g', aliases: ['tomata'] },
      { name: 'Green Chillies', quantity: 30, unit: 'g', aliases: ['pacchimirchi'] },
      { name: 'Coriander Leaves (Bunch)', quantity: 1, unit: 'pcs', aliases: ['kotthimeera'] },
      { name: 'Mint Leaves (Bunch)', quantity: 1, unit: 'pcs', aliases: ['podina'] },
      { name: 'Cumin Powder', quantity: 12, unit: 'g', aliases: ['jilakarra powder'] },
      { name: 'Table Salt', quantity: 20, unit: 'g' },
    ],
  },
  {
    label: 'Traditional Curry / Masala / Gravy',
    keywords: ['curry', 'masala', 'gravy', 'kadai', 'handi', 'do pyaza', 'bhuna', 'iguru', 'koora', 'gongura'],
    exclude: ['biryani', 'pulao', 'pulav', 'rice'],
    category: 'Main Course',
    suggestedPrice: 165,
    prepNotes: 'Sauté sliced onions with whole spices until golden, cook ginger-garlic and ground spices with tomatoes until oil separates, simmer protein/vegetables until tender, and garnish with fresh coriander.',
    per10: [
      { name: 'Onions', quantity: 650, unit: 'g', aliases: ['ullipaayalu'] },
      { name: 'Tomatoes', quantity: 500, unit: 'g', aliases: ['tomata'] },
      { name: 'Cooking Oil', quantity: 250, unit: 'ml' },
      { name: 'Ginger', quantity: 50, unit: 'g', aliases: ['allam'] },
      { name: 'Garlic', quantity: 50, unit: 'g', aliases: ['vellulli'] },
      { name: 'Red Chilli Powder', quantity: 32, unit: 'g', aliases: ['kaaram'] },
      { name: 'Turmeric Powder', quantity: 10, unit: 'g', aliases: ['pasupu'] },
      { name: 'Coriander Powder', quantity: 28, unit: 'g', aliases: ['dhaniya powder'] },
      { name: 'Cumin Powder', quantity: 15, unit: 'g', aliases: ['jilakarra powder'] },
      { name: 'Green Chillies', quantity: 40, unit: 'g', aliases: ['pacchimirchi'] },
      { name: 'Curry Leaves', quantity: 20, unit: 'g', aliases: ['karivepaku'] },
      { name: 'Coriander Leaves (Bunch)', quantity: 1, unit: 'pcs', aliases: ['kotthimeera'] },
      { name: 'Table Salt', quantity: 30, unit: 'g' },
    ],
  },
  {
    label: 'Flatbread / Roti / Naan',
    keywords: ['roti', 'naan', 'paratha', 'rumali', 'kulcha', 'puri', 'poori'],
    category: 'Breads',
    suggestedPrice: 35,
    vegetarianByDefault: true,
    prepNotes: 'Knead soft dough with refined flour, milk, oil, and salt. Rest 45 minutes, roll thin, and cook on a blazing-hot tawa/inverted kadai; brush with ghee or butter.',
    per10: [
      { name: 'Refined Wheat Flour (Maida)', quantity: 750, unit: 'g', aliases: ['maida'] },
      { name: 'Milk', quantity: 200, unit: 'ml' },
      { name: 'Cooking Oil', quantity: 80, unit: 'ml' },
      { name: 'Table Salt', quantity: 15, unit: 'g' },
      { name: 'Ghee (Clarified Butter)', quantity: 60, unit: 'g' },
      { name: 'Butter', quantity: 40, unit: 'g', aliases: ['vijaya butter'] },
    ],
  },
  {
    label: 'Rice Special',
    keywords: ['rice'],
    category: 'Main Course',
    suggestedPrice: 110,
    vegetarianByDefault: true,
    prepNotes: 'Soak aged rice, temper whole spices in ghee and oil, sauté aromatics, and steam gently until grains remain separate.',
    per10: [
      { name: 'Basmati Rice', quantity: 1.2, unit: 'kg', aliases: ['rice'] },
      { name: 'Onions', quantity: 350, unit: 'g', aliases: ['ullipaayalu'] },
      { name: 'Ghee (Clarified Butter)', quantity: 100, unit: 'g' },
      { name: 'Cooking Oil', quantity: 120, unit: 'ml' },
      { name: 'Green Cardamom', quantity: 8, unit: 'pcs', aliases: ['yaalukalu'] },
      { name: 'Cloves', quantity: 6, unit: 'g', aliases: ['lavangaalu'] },
      { name: 'Cinnamon Stick', quantity: 10, unit: 'g', aliases: ['dalsinchekka'] },
      { name: 'Table Salt', quantity: 30, unit: 'g' },
    ],
  },
];

const STOP_WORDS = new Set([
  'the', 'and', 'with', 'style', 'special', 'royal', 'hyderabadi', 'indian',
  'deccan', 'classic', 'new', 'fresh', 'hot', 'spicy', 'rich', 'ki', 'ka', 'ke',
  'dum', 'mini', 'jumbo', 'full', 'half', 'dish', 'recipe', 'menu', 'banquet',
]);

function tokenizeDishName(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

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

function findMatchingInventoryItem(
  spec: { name: string; aliases?: string[] },
  inventory: InventoryItem[]
): InventoryItem | undefined {
  const targets = [spec.name, ...(spec.aliases ?? [])]
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  // Pass 1: exact match on proper English name or raw DB name
  for (const target of targets) {
    const exact = inventory.find((i) => {
      const proper = getProperIngredientName(i.name).toLowerCase();
      const raw = i.name.replace(/_/g, ' ').trim().toLowerCase();
      return proper === target || raw === target;
    });
    if (exact) return exact;
  }

  // Pass 2: alias-aware substring match via matchesIngredientSearch
  for (const target of targets) {
    if (target.length < 3) continue;
    const hit = inventory.find((i) => matchesIngredientSearch(i.name, target));
    if (hit) return hit;
  }

  // Pass 3: match on significant primary word (>= 4 chars) avoiding short generic words
  const primaryWord = targets[0]?.split(/[\s(/]/)[0] ?? '';
  if (primaryWord.length >= 4 && !['sweet', 'fresh', 'table', 'dried', 'white', 'black', 'green', 'yellow', 'broken', 'refined', 'unsweetened', 'cooking'].includes(primaryWord)) {
    return inventory.find((i) => {
      const proper = getProperIngredientName(i.name).toLowerCase();
      return proper.includes(primaryWord) || i.name.toLowerCase().includes(primaryWord);
    });
  }

  return undefined;
}

function matchesKeyword(text: string, kw: string): boolean {
  if (kw.length <= 4) {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
  }
  return text.includes(kw);
}

function pickBestProfile(dishLower: string): BaseDishProfile | null {
  let best: { profile: BaseDishProfile; matchLen: number } | null = null;
  for (const profile of DISH_PROFILES) {
    if (profile.exclude?.some((ex) => matchesKeyword(dishLower, ex))) continue;
    for (const kw of profile.keywords) {
      if (matchesKeyword(dishLower, kw)) {
        if (!best || kw.length > best.matchLen) {
          best = { profile, matchLen: kw.length };
        }
      }
    }
  }
  return best?.profile ?? null;
}

/**
 * Recommends ingredients strictly from the user's existing inventory list
 * that are relevant to the typed dish name.
 * Combines:
 *   1. Direct dish-name ingredient keyword matches (e.g., "Mutton", "Gongura", "Brinjal")
 *   2. Curated Hyderabadi/Indian banquet chef dish profiles + protein/veg modifiers
 *   3. Patterns learned from the owner's previously saved recipes
 */
export function recommendInventoryIngredientsForDish(params: {
  dishName: string;
  baseServings: number;
  inventoryItems: InventoryItem[];
  existingRecipes?: Recipe[];
  alreadyAddedIds?: string[];
}): DishRecommendationResult {
  const dish = params.dishName.trim();
  if (dish.length < 2 || params.inventoryItems.length === 0) {
    return {
      category: null,
      suggestedPrice: null,
      prepNotes: null,
      profileLabel: null,
      recommendations: [],
    };
  }

  const dishLower = dish.toLowerCase();
  const servings = Math.max(1, params.baseServings || 10);
  const factor = servings / 10;
  const addedSet = new Set(params.alreadyAddedIds ?? []);
  const byId = new Map<string, InventoryIngredientRecommendation>();

  const upsert = (
    item: InventoryItem,
    quantity: number,
    unit: InventoryUnit,
    reason: RecommendationReason,
    score: number,
    detail?: string
  ) => {
    const existing = byId.get(item.id);
    if (existing && existing.score >= score) return;
    byId.set(item.id, {
      item,
      properName: getProperIngredientName(item.name),
      quantity: roundQty(quantity, unit),
      unit,
      reason,
      detail,
      score,
      alreadyAdded: addedSet.has(item.id),
    });
  };

  // Layer 1: Direct dish-name matching against real inventory items
  const dishTokens = tokenizeDishName(dish);
  for (const token of dishTokens) {
    if (token.length < 4) continue;
    for (const inv of params.inventoryItems) {
      if (matchesIngredientSearch(inv.name, token)) {
        upsert(inv, inv.default_unit === 'g' || inv.default_unit === 'ml' ? 250 * factor : Math.max(1, factor), inv.default_unit, 'Matches Dish Name', 100, `Contains "${token}"`);
      }
    }
  }

  // Layer 2: Explicit hero modifiers (Mutton, Chicken, Egg, Brinjal, Gongura, Chana Dal, Bottle Gourd, Veg)
  const matchedModifiers = HERO_MODIFIERS.filter((m) =>
    m.keywords.some((kw) => matchesKeyword(dishLower, kw))
  );
  const hasProteinOverride = matchedModifiers.some((m) => m.replacesProtein);

  for (const mod of matchedModifiers) {
    for (const spec of mod.per10) {
      const inv = findMatchingInventoryItem(spec, params.inventoryItems);
      if (inv) {
        upsert(inv, spec.quantity * factor, spec.unit, 'Matches Dish Name', 95, mod.label);
      }
    }
  }

  // Layer 3: Best matching culinary dish profile (strictly respecting protein overrides & veg dishes!)
  const profile = pickBestProfile(dishLower);
  if (profile) {
    const specs: IngredientSpec[] = [...profile.per10];
    if (!hasProteinOverride && !profile.vegetarianByDefault && profile.defaultHero) {
      specs.unshift(...profile.defaultHero);
    }

    // If Mutton/Chicken Curry is typed and Mutton/Chicken Masala exists in inventory, recommend it too!
    if (dishLower.includes('mutton') && (dishLower.includes('curry') || dishLower.includes('masala') || dishLower.includes('biryani'))) {
      specs.push({ name: 'Mutton Masala', quantity: 35, unit: 'g', aliases: ['mutton masala'] });
    }

    for (const spec of specs) {
      const inv = findMatchingInventoryItem(spec, params.inventoryItems);
      if (inv) {
        // Avoid adding conflicting meat if vegetarian or different protein was requested
        const properLower = inv.name.toLowerCase();
        if (hasProteinOverride && matchedModifiers.some((m) => m.label === 'Vegetarian')) {
          if (properLower.includes('chicken') || properLower.includes('mutton') || properLower.includes('egg')) {
            continue;
          }
        }
        upsert(inv, spec.quantity * factor, spec.unit, 'Chef Recommendation', 80, profile.label);
      }
    }
  }

  // Layer 4: Learn from the owner's previously saved recipes sharing dish keywords
  if (params.existingRecipes && params.existingRecipes.length > 0 && dishTokens.length > 0) {
    const invById = new Map(params.inventoryItems.map((i) => [i.id, i]));
    const scoredRecipes = params.existingRecipes
      .map((r) => {
        const rTokens = new Set(tokenizeDishName(r.name));
        const overlap = dishTokens.filter((t) => rTokens.has(t)).length;
        return { recipe: r, overlap };
      })
      .filter((x) => x.overlap > 0 && (x.recipe.ingredients?.length ?? 0) > 0)
      .sort((a, b) => b.overlap - a.overlap)
      .slice(0, 3);

    for (const { recipe, overlap } of scoredRecipes) {
      const recipeBase = Math.max(1, recipe.base_servings || 10);
      for (const ing of recipe.ingredients ?? []) {
        const inv = invById.get(ing.inventory_item_id);
        if (!inv) continue;
        // Skip meat learned from a different protein's recipe if user explicitly specified Vegetarian/Egg/Mutton/Chicken
        const invNameLower = getProperIngredientName(inv.name).toLowerCase();
        const wantsVeg = matchedModifiers.some((m) => m.label === 'Vegetarian');
        const wantsMutton = matchedModifiers.some((m) => m.label === 'Mutton');
        const wantsChicken = matchedModifiers.some((m) => m.label === 'Chicken');
        if (wantsVeg && (invNameLower.includes('chicken') || invNameLower.includes('mutton') || invNameLower.includes('egg'))) {
          continue;
        }
        if (wantsMutton && !wantsChicken && invNameLower.includes('chicken')) continue;
        if (wantsChicken && !wantsMutton && invNameLower.includes('mutton')) continue;

        const scaledQty = (Number(ing.quantity_per_base) / recipeBase) * servings;
        upsert(
          inv,
          scaledQty > 0 ? scaledQty : 1,
          ing.unit,
          'From Similar Recipe',
          60 + overlap * 5,
          recipe.name
        );
      }
    }
  }

  const recommendations = Array.from(byId.values()).sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.properName.localeCompare(b.properName);
  });

  const profileLabel = [
    ...matchedModifiers.map((m) => m.label),
    profile?.label,
  ]
    .filter(Boolean)
    .join(' · ') || null;

  return {
    category: profile?.category ?? null,
    suggestedPrice: profile?.suggestedPrice ?? null,
    prepNotes: profile?.prepNotes ?? null,
    profileLabel,
    recommendations,
  };
}

/**
 * Generates an editable recipe ingredient draft scaled to baseServings.
 * Calls Gemini AI via Supabase Edge Function first (sending the full inventory list);
 * falls back seamlessly to the smart inventory-strict recommendation engine.
 */
export async function generateRecipeDraft(params: {
  dishName: string;
  baseServings: number;
  category?: string;
  availableInventory: InventoryItem[];
  existingRecipes?: Recipe[];
}): Promise<GeneratedRecipeDraft> {
  const servings = Math.max(1, params.baseServings || 10);
  const dish = params.dishName.trim();

  try {
    const raw = await invokeAiAssistant({
      action: 'generate_recipe',
      recipeName: dish,
      guestCount: servings,
      ingredients: params.availableInventory
        .slice(0, 250)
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
    // Smoothly fall back to smart inventory-backed recommender
  }

  const local = recommendInventoryIngredientsForDish({
    dishName: dish,
    baseServings: servings,
    inventoryItems: params.availableInventory,
    existingRecipes: params.existingRecipes,
  });

  return {
    category: local.category || params.category || 'Main Course',
    suggestedPrice: local.suggestedPrice ?? 150,
    prepNotes: local.prepNotes || '',
    ingredients: local.recommendations.map((rec) => ({
      name: rec.properName,
      quantity: rec.quantity,
      unit: rec.unit,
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
    const found = findMatchingInventoryItem({ name: ing.name }, inventory);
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
