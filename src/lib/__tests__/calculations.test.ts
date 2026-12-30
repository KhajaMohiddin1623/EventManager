import { describe, expect, it } from 'vitest';
import {
  aggregateScaledRecipeIngredients,
  calculatePackageTotals,
  calculateShortage,
  calculateStaffEarning,
  convertUnitQuantity,
  normalizeKitchenQuantityUnit,
  roundKitchenQuantity,
  scaleRecipeIngredient,
} from '../calculations';

describe('calculations', () => {
  it('converts compatible units accurately and rejects incompatible units', () => {
    expect(convertUnitQuantity(1500, 'g', 'kg')).toBe(1.5);
    expect(convertUnitQuantity(2.5, 'l', 'ml')).toBe(2500);
    expect(() => convertUnitQuantity(1, 'kg', 'l')).toThrow(/Incompatible units/);
  });

  it('scales recipe ingredients with practical catering rounding by scale', () => {
    // 10 kg rice for 100 base servings -> 350 guests at 1.0 multiplier, 0.8 yield => 43.75 -> 44 kg
    expect(
      scaleRecipeIngredient({
        quantityPerBase: 10,
        baseServings: 100,
        guestCount: 350,
        portionMultiplier: 1,
        yieldFactor: 0.8,
      })
    ).toBe(44);

    // Small batches (< 5) keep 0.25 step
    expect(roundKitchenQuantity(1.12)).toBe(1);
    expect(roundKitchenQuantity(1.13)).toBe(1.25);
    expect(roundKitchenQuantity(1.38)).toBe(1.5);
    expect(roundKitchenQuantity(1.72)).toBe(1.75);
    expect(roundKitchenQuantity(1.9)).toBe(2);
    // Medium batches (5..19.99) round to 0.5 step
    expect(roundKitchenQuantity(12.2)).toBe(12);
    expect(roundKitchenQuantity(12.35)).toBe(12.5);
    // Larger batches (20..99.99) round to whole numbers; >= 100 rounds to nearest 5
    expect(roundKitchenQuantity(43.75)).toBe(44);
    expect(roundKitchenQuantity(169.25)).toBe(170);
    expect(roundKitchenQuantity(259.75)).toBe(260);
    // Tiny spice weights (< 0.125) are preserved rather than dropping to 0
    expect(roundKitchenQuantity(0.05)).toBe(0.05);
    expect(roundKitchenQuantity(0.005)).toBe(0.005);
  });

  it('converts quantities < 1 kg to grams and < 1 l to ml while keeping >= 1 in Kg/Litre', () => {
    expect(normalizeKitchenQuantityUnit(0.5, 'kg')).toEqual({ quantity: 500, unit: 'g' });
    expect(normalizeKitchenQuantityUnit(0.25, 'kg')).toEqual({ quantity: 250, unit: 'g' });
    expect(normalizeKitchenQuantityUnit(0.2, 'kg')).toEqual({ quantity: 200, unit: 'g' });
    expect(normalizeKitchenQuantityUnit(0.05, 'kg')).toEqual({ quantity: 50, unit: 'g' });
    expect(normalizeKitchenQuantityUnit(0.005, 'kg')).toEqual({ quantity: 5, unit: 'g' });
    expect(normalizeKitchenQuantityUnit(1.2, 'kg')).toEqual({ quantity: 1.25, unit: 'kg' });
    expect(normalizeKitchenQuantityUnit(169.25, 'kg')).toEqual({ quantity: 170, unit: 'kg' });
    expect(normalizeKitchenQuantityUnit(259.75, 'kg')).toEqual({ quantity: 260, unit: 'kg' });

    expect(normalizeKitchenQuantityUnit(0.5, 'l')).toEqual({ quantity: 500, unit: 'ml' });
    expect(normalizeKitchenQuantityUnit(1.6, 'l')).toEqual({ quantity: 1.5, unit: 'l' });
    expect(normalizeKitchenQuantityUnit(1250, 'g')).toEqual({ quantity: 1.25, unit: 'kg' });
    expect(normalizeKitchenQuantityUnit(14.4, 'pcs')).toEqual({ quantity: 14, unit: 'pcs' });
  });

  it('aggregates multiple dishes and normalizes final kg/g and l/ml totals', () => {
    const result = aggregateScaledRecipeIngredients(
      [
        {
          recipe: {
            base_servings: 300,
            yield_factor: 1,
            ingredients: [
              {
                inventory_item_id: 'allam',
                quantity_per_base: 0.5,
                unit: 'kg',
                inventory_item: { name: 'Allam' },
              },
              {
                inventory_item_id: 'pasupu',
                quantity_per_base: 0.05,
                unit: 'kg',
                inventory_item: { name: 'Pasupu' },
              },
              {
                inventory_item_id: 'soya',
                quantity_per_base: 0.5,
                unit: 'l',
                inventory_item: { name: 'Soya Sos' },
              },
            ],
          },
        },
        {
          recipe: {
            base_servings: 300,
            yield_factor: 1,
            ingredients: [
              {
                inventory_item_id: 'allam',
                quantity_per_base: 0.5,
                unit: 'kg',
                inventory_item: { name: 'Allam' },
              },
            ],
          },
        },
      ],
      300
    );

    expect(result).toEqual([
      { inventory_item_id: 'allam', name: 'Allam', quantity: 1, unit: 'kg' },
      { inventory_item_id: 'pasupu', name: 'Pasupu', quantity: 50, unit: 'g' },
      { inventory_item_id: 'soya', name: 'Soya Sos', quantity: 500, unit: 'ml' },
    ]);
  });

  it('calculates inventory shortages while respecting other events reservations', () => {
    const res = calculateShortage({
      requiredQty: 50,
      currentStock: 60,
      reservedStock: 25,
      alreadyReservedForThisEvent: 5,
    });
    // Other events hold 20; available unreserved = 40; purchase required = 10
    expect(res.availableUnreserved).toBe(40);
    expect(res.purchaseRequired).toBe(10);
  });

  it('calculates Event Builder package totals and gross profit', () => {
    const summary = calculatePackageTotals(
      [
        { quantity: 300, unitSellingPrice: 450, unitInternalCost: 280 },
        { quantity: 1, unitSellingPrice: 25000, unitInternalCost: 14000 },
        { quantity: 1, unitSellingPrice: 5000, unitInternalCost: 2000, cancelled: true },
      ],
      10000
    );
    expect(summary.grossSelling).toBe(160000);
    expect(summary.netSelling).toBe(150000);
    expect(summary.internalCost).toBe(98000);
    expect(summary.estimatedGrossProfit).toBe(52000);
  });

  it('calculates staff earnings across daily and Deksha modes', () => {
    expect(
      calculateStaffEarning({
        dailyRate: 1200,
        daysWorked: 2,
        rateMode: 'daily',
      })
    ).toBe(2400);

    expect(
      calculateStaffEarning({
        dailyRate: 800,
        daysWorked: 1,
        rateMode: 'daily_plus_deksha',
        dekshaCount: 4,
        perDekshaRate: 350,
      })
    ).toBe(2200);
  });
});
