import type { CatalogItem, Menu, Recipe } from '../types/database';

export const DISH_IMAGE_MAP: Record<string, string> = {
  'butter chicken': '/images/dishes/butter-chicken.jpg',
  'chicken fry': '/images/dishes/chicken-fry.jpg',
  'chicken biryani': '/images/dishes/chicken-biryani.jpg',
  'bagara rice': '/images/dishes/bagara-rice.jpg',
  'chicken curry': '/images/dishes/chicken-curry.jpg',
  'mutton curry': '/images/dishes/mutton-curry.jpg',
  'mutton biryani': '/images/dishes/mutton-biryani.jpg',
  'bread halwa': '/images/dishes/bread-halwa.jpg',
  'rumali roti': '/images/dishes/rumali-roti.jpg',
  'kushka rice': '/images/dishes/bagara-rice.jpg',
};

export const DEFAULT_DISH_PLATE_PRICE: Record<string, number> = {
  'butter chicken': 160,
  'chicken fry': 150,
  'chicken biryani': 220,
  'bagara rice': 110,
  'chicken curry': 140,
  'mutton curry': 240,
  'mutton biryani': 280,
  'bread halwa': 75,
  'rumali roti': 35,
  'kushka rice': 95,
};

export const STAGE_IMAGES = {
  royalStage: '/images/stages/royal-wedding-stage.jpg',
  banquetBuffet: '/images/stages/banquet-buffet.jpg',
  receptionDecor: '/images/stages/reception-decor.jpg',
} as const;

export function resolveDishImage(dishName: string, explicitUrl?: string | null): string {
  if (explicitUrl && explicitUrl.trim()) return explicitUrl.trim();
  const key = dishName.trim().toLowerCase();
  if (DISH_IMAGE_MAP[key]) return DISH_IMAGE_MAP[key];
  if (key.includes('biryani') && key.includes('mutton')) return '/images/dishes/mutton-biryani.jpg';
  if (key.includes('biryani')) return '/images/dishes/chicken-biryani.jpg';
  if (key.includes('rice') || key.includes('pulao') || key.includes('kushka')) {
    return '/images/dishes/bagara-rice.jpg';
  }
  if (key.includes('halwa') || key.includes('sweet') || key.includes('dessert') || key.includes('meetha')) {
    return '/images/dishes/bread-halwa.jpg';
  }
  if (key.includes('roti') || key.includes('naan')) return '/images/dishes/rumali-roti.jpg';
  if (key.includes('fry') || key.includes('65') || key.includes('kabab') || key.includes('starter')) {
    return '/images/dishes/chicken-fry.jpg';
  }
  if (key.includes('mutton')) return '/images/dishes/mutton-curry.jpg';
  if (key.includes('butter')) return '/images/dishes/butter-chicken.jpg';
  return '/images/dishes/chicken-curry.jpg';
}

export function resolveMenuImage(menu: Pick<Menu, 'name' | 'image_url'>): string {
  if (menu.image_url && menu.image_url.trim()) return menu.image_url.trim();
  const key = menu.name.trim().toLowerCase();
  if (key.includes('royal') || key.includes('wedding') || key.includes('grand')) {
    return STAGE_IMAGES.royalStage;
  }
  return STAGE_IMAGES.banquetBuffet;
}

export function resolveCatalogItemImage(
  item: Pick<CatalogItem, 'name' | 'image_url'> & { category?: { name: string } | null }
): string {
  if (item.image_url && item.image_url.trim()) return item.image_url.trim();
  const cat = (item.category?.name ?? '').trim().toLowerCase();
  const name = item.name.trim().toLowerCase();

  if (cat === 'menus' || cat === 'catering') {
    if (DISH_IMAGE_MAP[name]) return DISH_IMAGE_MAP[name];
    return STAGE_IMAGES.banquetBuffet;
  }
  if (cat === 'stage' || cat === 'decoration' || name.includes('stage') || name.includes('mandap')) {
    return STAGE_IMAGES.royalStage;
  }
  return STAGE_IMAGES.receptionDecor;
}

/**
 * Resolves the per-plate selling price of a recipe for Craft My Plate, checking:
 * 1) Recipe's own per_plate_price if > 0
 * 2) Matching CatalogItem selling_price (in 'Menus' / 'Catering') if > 0
 * 3) Curated MOIN EVENTS default per-plate rate
 */
export function resolveRecipePlatePrice(
  recipe: Pick<Recipe, 'name' | 'per_plate_price'>,
  catalogItems?: ReadonlyArray<Pick<CatalogItem, 'name' | 'selling_price'>>
): number {
  const ownPrice = Number(recipe.per_plate_price ?? 0);
  if (ownPrice > 0) return ownPrice;

  const catalogMatch = catalogItems?.find(
    (c) => c.name.trim().toLowerCase() === recipe.name.trim().toLowerCase()
  );
  if (catalogMatch && Number(catalogMatch.selling_price) > 0) {
    return Number(catalogMatch.selling_price);
  }

  return DEFAULT_DISH_PLATE_PRICE[recipe.name.trim().toLowerCase()] ?? 120;
}

/**
 * Pure helper to calculate total per-plate cost and guest total for Craft My Plate.
 */
export function calculateCraftedPlateCost(
  selectedRecipes: ReadonlyArray<{ price: number }>,
  guestCount: number
): { perPlateCost: number; eventTotal: number } {
  const perPlateCost = selectedRecipes.reduce((sum, item) => sum + Math.max(0, item.price), 0);
  const safeGuests = Math.max(1, Math.round(guestCount));
  return {
    perPlateCost: Math.round(perPlateCost * 100) / 100,
    eventTotal: Math.round(perPlateCost * safeGuests * 100) / 100,
  };
}
