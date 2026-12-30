import { describe, expect, it } from 'vitest';
import {
  calculateCraftedPlateCost,
  resolveDishImage,
  resolveRecipePlatePrice,
} from '../visualAssets';

describe('Craft My Plate & visual assets', () => {
  it('calculates per-plate cost and guest total dynamically from selected items', () => {
    const res = calculateCraftedPlateCost(
      [{ price: 220 }, { price: 160 }, { price: 75 }],
      300
    );
    expect(res.perPlateCost).toBe(455);
    expect(res.eventTotal).toBe(136500);
  });

  it('resolves recipe dish images and plate selling prices with fallbacks', () => {
    expect(resolveDishImage('Butter Chicken')).toBe('/images/dishes/butter-chicken.jpg');
    expect(resolveDishImage('Mutton Biryani')).toBe('/images/dishes/mutton-biryani.jpg');
    expect(resolveDishImage('Custom Dish', 'https://example.com/custom.jpg')).toBe(
      'https://example.com/custom.jpg'
    );

    expect(
      resolveRecipePlatePrice({ name: 'Chicken Biryani', per_plate_price: 0 }, [
        { name: 'Chicken Biryani', selling_price: 260 },
      ])
    ).toBe(260);

    expect(
      resolveRecipePlatePrice({ name: 'Chicken Biryani', per_plate_price: 290 }, [
        { name: 'Chicken Biryani', selling_price: 260 },
      ])
    ).toBe(290);
  });
});
