export type UnitType = 'kg' | 'g' | 'l' | 'ml' | 'pcs' | 'pkt' | 'box' | 'tin' | 'set';

/**
 * Converts compatible units (kg <-> g, l <-> ml).
 * Throws if units belong to incompatible dimensions to prevent silent errors.
 */
export function convertUnitQuantity(qty: number, fromUnit: UnitType, toUnit: UnitType): number {
  if (fromUnit === toUnit) return qty;
  if (fromUnit === 'g' && toUnit === 'kg') return qty / 1000;
  if (fromUnit === 'kg' && toUnit === 'g') return qty * 1000;
  if (fromUnit === 'ml' && toUnit === 'l') return qty / 1000;
  if (fromUnit === 'l' && toUnit === 'ml') return qty * 1000;
  throw new Error(`Incompatible units: cannot convert ${fromUnit} to ${toUnit}`);
}

/**
 * Rounds kitchen quantities for practical catering procurement:
 * - < 0.125: preserved to 3 decimals (so small spices convert cleanly to grams/ml)
 * - < 5: nearest 0.25 step (e.g. 1.25, 2.5)
 * - 5 to < 20: nearest 0.5 step (e.g. 8.5, 12)
 * - 20 to < 100: nearest whole number (e.g. 44, 67)
 * - >= 100: nearest 5 (e.g. 169.25 -> 170, 259.75 -> 260)
 */
export function roundKitchenQuantity(qty: number): number {
  if (!Number.isFinite(qty) || qty <= 0) return 0;
  if (qty < 0.125) {
    return Math.round(qty * 1000) / 1000;
  }
  if (qty < 5) {
    return Math.round(qty * 4) / 4;
  }
  if (qty < 20) {
    return Math.round(qty * 2) / 2;
  }
  if (qty < 100) {
    return Math.round(qty);
  }
  return Math.round(qty / 5) * 5;
}

function roundSubUnitQuantity(subQty: number): number {
  if (!Number.isFinite(subQty) || subQty <= 0) return 0;
  if (subQty < 25) return Math.max(1, Math.round(subQty));
  return Math.round(subQty / 5) * 5;
}

/**
 * Normalizes kitchen quantities into natural practical units:
 * - Mass < 1 kg -> Grams ('g'), >= 1 kg -> 'kg' rounded to nearest quarter step
 * - Volume < 1 l -> Milliliters ('ml'), >= 1 l -> 'l' rounded to nearest quarter step
 * - Countable/other units -> kept as original unit with quarter-step rounding
 */
export function normalizeKitchenQuantityUnit(
  quantity: number,
  unit: string
): { quantity: number; unit: string } {
  const u = unit.trim().toLowerCase();

  if (u === 'kg' || u === 'g') {
    const totalKg = u === 'g' ? quantity / 1000 : quantity;
    if (!Number.isFinite(totalKg) || totalKg <= 0) {
      return { quantity: 0, unit: u === 'g' ? 'g' : 'kg' };
    }
    if (totalKg >= 1) {
      return { quantity: roundKitchenQuantity(totalKg), unit: 'kg' };
    }
    const grams = roundSubUnitQuantity(totalKg * 1000);
    if (grams >= 1000) {
      return { quantity: 1, unit: 'kg' };
    }
    return { quantity: grams, unit: 'g' };
  }

  if (u === 'l' || u === 'litre' || u === 'liter' || u === 'ml') {
    const totalL = u === 'ml' ? quantity / 1000 : quantity;
    if (!Number.isFinite(totalL) || totalL <= 0) {
      return { quantity: 0, unit: u === 'ml' ? 'ml' : 'l' };
    }
    if (totalL >= 1) {
      return { quantity: roundKitchenQuantity(totalL), unit: 'l' };
    }
    const ml = roundSubUnitQuantity(totalL * 1000);
    if (ml >= 1000) {
      return { quantity: 1, unit: 'l' };
    }
    return { quantity: ml, unit: 'ml' };
  }

  if (!Number.isFinite(quantity) || quantity <= 0) {
    return { quantity: 0, unit };
  }
  if (quantity >= 100) {
    return { quantity: Math.round(quantity / 5) * 5, unit };
  }
  return { quantity: Math.max(1, Math.round(quantity)), unit };
}

/**
 * Scales a recipe ingredient without rounding (used prior to multi-dish aggregation and unit normalization).
 */
export function scaleRawRecipeIngredient(params: {
  quantityPerBase: number;
  baseServings: number;
  guestCount: number;
  portionMultiplier?: number;
  yieldFactor?: number;
}): number {
  const {
    quantityPerBase,
    baseServings,
    guestCount,
    portionMultiplier = 1,
    yieldFactor = 1,
  } = params;

  if (baseServings <= 0) throw new Error('baseServings must be positive');
  if (guestCount <= 0) throw new Error('guestCount must be positive');
  if (yieldFactor <= 0) throw new Error('yieldFactor must be positive');

  return (quantityPerBase * (guestCount / baseServings) * portionMultiplier) / yieldFactor;
}

/**
 * Scales a recipe ingredient quantity for an event's guest count, portion multiplier, and yield factor.
 */
export function scaleRecipeIngredient(params: {
  quantityPerBase: number;
  baseServings: number;
  guestCount: number;
  portionMultiplier?: number;
  yieldFactor?: number;
}): number {
  return roundKitchenQuantity(scaleRawRecipeIngredient(params));
}

/**
 * Scales a recipe ingredient and converts < 1 kg to Grams ('g') or < 1 l to Milliliters ('ml').
 */
export function scaleAndNormalizeIngredient(params: {
  quantityPerBase: number;
  baseServings: number;
  guestCount: number;
  portionMultiplier?: number;
  yieldFactor?: number;
  unit: string;
}): { quantity: number; unit: string } {
  const raw = scaleRawRecipeIngredient(params);
  return normalizeKitchenQuantityUnit(raw, params.unit);
}

/**
 * Aggregates ingredients across multiple scaled dishes, combining compatible mass (kg/g)
 * and volume (l/ml) totals before normalizing each final row to Kg/g or Litre/ml.
 */
export function aggregateScaledRecipeIngredients(
  dishes: ReadonlyArray<{
    portionMultiplier?: number;
    recipe: {
      base_servings: number;
      yield_factor: number;
      ingredients?: ReadonlyArray<{
        inventory_item_id: string;
        quantity_per_base: number;
        unit: string;
        inventory_item?: { name: string } | null;
      }>;
    };
  }>,
  guestCount: number
): Array<{ inventory_item_id: string; name: string; quantity: number; unit: string }> {
  const agg = new Map<
    string,
    { inventory_item_id: string; name: string; rawQty: number; baseUnit: string }
  >();

  for (const entry of dishes) {
    const { recipe, portionMultiplier = 1 } = entry;
    for (const ing of recipe.ingredients ?? []) {
      const rawQty = scaleRawRecipeIngredient({
        quantityPerBase: Number(ing.quantity_per_base),
        baseServings: recipe.base_servings,
        guestCount,
        portionMultiplier,
        yieldFactor: recipe.yield_factor,
      });

      const u = ing.unit.trim().toLowerCase();
      let dimKey = `${ing.inventory_item_id}::${ing.unit}`;
      let baseUnit = ing.unit;
      let canonicalQty = rawQty;

      if (u === 'kg' || u === 'g') {
        dimKey = `${ing.inventory_item_id}::mass`;
        baseUnit = 'kg';
        canonicalQty = u === 'g' ? rawQty / 1000 : rawQty;
      } else if (u === 'l' || u === 'litre' || u === 'liter' || u === 'ml') {
        dimKey = `${ing.inventory_item_id}::volume`;
        baseUnit = 'l';
        canonicalQty = u === 'ml' ? rawQty / 1000 : rawQty;
      }

      const existing = agg.get(dimKey);
      if (existing) {
        existing.rawQty += canonicalQty;
      } else {
        agg.set(dimKey, {
          inventory_item_id: ing.inventory_item_id,
          name: ing.inventory_item?.name ?? 'Ingredient',
          rawQty: canonicalQty,
          baseUnit,
        });
      }
    }
  }

  return Array.from(agg.values())
    .map((item) => {
      const normalized = normalizeKitchenQuantityUnit(item.rawQty, item.baseUnit);
      return {
        inventory_item_id: item.inventory_item_id,
        name: item.name,
        quantity: normalized.quantity,
        unit: normalized.unit,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Calculates required purchase shortage accounting for current stock and stock reserved for other events.
 */
export function calculateShortage(params: {
  requiredQty: number;
  currentStock: number;
  reservedStock: number;
  alreadyReservedForThisEvent?: number;
}): {
  availableUnreserved: number;
  purchaseRequired: number;
} {
  const {
    requiredQty,
    currentStock,
    reservedStock,
    alreadyReservedForThisEvent = 0,
  } = params;

  const otherReservations = Math.max(reservedStock - alreadyReservedForThisEvent, 0);
  const availableUnreserved = Math.max(currentStock - otherReservations, 0);
  const purchaseRequired = Math.max(requiredQty - availableUnreserved, 0);

  return {
    availableUnreserved: Math.round(availableUnreserved * 1000) / 1000,
    purchaseRequired: Math.round(purchaseRequired * 1000) / 1000,
  };
}

/**
 * Computes Event Builder cart summary figures for UI preview (server triggers remain authoritative).
 */
export function calculatePackageTotals(
  items: ReadonlyArray<{
    quantity: number;
    unitSellingPrice: number;
    unitInternalCost: number;
    cancelled?: boolean;
  }>,
  discountAmount = 0
) {
  let grossSelling = 0;
  let internalCost = 0;

  for (const item of items) {
    if (item.cancelled) continue;
    grossSelling += item.quantity * item.unitSellingPrice;
    internalCost += item.quantity * item.unitInternalCost;
  }

  grossSelling = Math.round(grossSelling * 100) / 100;
  internalCost = Math.round(internalCost * 100) / 100;
  const netSelling = Math.max(Math.round((grossSelling - discountAmount) * 100) / 100, 0);
  const estimatedGrossProfit = Math.round((netSelling - internalCost) * 100) / 100;

  return {
    grossSelling,
    discountAmount,
    netSelling,
    internalCost,
    estimatedGrossProfit,
  };
}

/**
 * Calculates staff earnings supporting daily rate + Deksha / event-quantity rule.
 */
export function calculateStaffEarning(params: {
  dailyRate: number;
  daysWorked?: number;
  rateMode: 'daily' | 'per_deksha' | 'daily_plus_deksha' | 'per_guest_tier';
  dekshaCount?: number;
  perDekshaRate?: number;
  guestCount?: number;
  perGuestRate?: number;
}): number {
  const {
    dailyRate,
    daysWorked = 1,
    rateMode,
    dekshaCount = 0,
    perDekshaRate = 0,
    guestCount = 0,
    perGuestRate = 0,
  } = params;

  let total = 0;
  if (rateMode === 'daily') {
    total = dailyRate * daysWorked;
  } else if (rateMode === 'per_deksha') {
    total = dekshaCount * perDekshaRate;
  } else if (rateMode === 'daily_plus_deksha') {
    total = dailyRate * daysWorked + dekshaCount * perDekshaRate;
  } else if (rateMode === 'per_guest_tier') {
    total = guestCount * perGuestRate;
  }

  return Math.round(total * 100) / 100;
}
