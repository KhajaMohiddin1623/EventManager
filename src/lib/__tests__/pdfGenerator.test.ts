import { describe, expect, it } from 'vitest';
import { paginateIngredientRows } from '../pdfGenerator';
import { formatDisplayUnit, translateTermBuiltIn } from '../cateringTranslations';
import {
  buildFilledSlipData,
  SLIP_GAMANIKA_NOTE,
  SLIP_ROWS,
} from '../cateringSlipTemplate';
import {
  classifyDishVisual,
  isLiquidPourKind,
  isRiceKind,
} from '../../features/catering/plateFood3D';
import type { Recipe } from '../../types/database';

describe('pdfGenerator pagination', () => {
  it('paginates long ingredient lists across multiple A4 pages cleanly', () => {
    const items = Array.from({ length: 63 }, (_, i) => ({
      name: `Item ${i + 1}`,
      quantity: 1,
      unit: 'kg',
    }));

    const pages = paginateIngredientRows(items, 25, 29);
    expect(pages.length).toBe(3);
    expect(pages[0].length).toBe(25);
    expect(pages[1].length).toBe(29);
    expect(pages[2].length).toBe(9);
  });

  it('returns one empty page slice when input is empty', () => {
    expect(paginateIngredientRows([])).toEqual([[]]);
  });

  it('preserves original recipe units (Kg, Grams, Litre, ml, Number) across languages', () => {
    expect(formatDisplayUnit('kg')).toBe('Kg');
    expect(formatDisplayUnit('g')).toBe('Grams');
    expect(formatDisplayUnit('l')).toBe('Litre');
    expect(formatDisplayUnit('ml')).toBe('ml');
    expect(formatDisplayUnit('pcs')).toBe('Number');

    expect(translateTermBuiltIn('g', 'English', 'unit')).toBe('Grams');
    expect(translateTermBuiltIn('ml', 'English', 'unit')).toBe('ml');
    expect(translateTermBuiltIn('l', 'English', 'unit')).toBe('Litre');
    expect(translateTermBuiltIn('pcs', 'English', 'unit')).toBe('Number');
    expect(translateTermBuiltIn('g', 'Telugu', 'unit')).toContain('గ్రాములు');
    expect(translateTermBuiltIn('ml', 'Telugu', 'unit')).toContain('ml');
    expect(translateTermBuiltIn('pcs', 'Hindi', 'unit')).toContain('Number');
  });

  it('maps Moin Catering ingredients and utensils onto the 3-column slip with Gamanika', () => {
    expect(SLIP_GAMANIKA_NOTE.Telugu).toContain('గమనిక :- అల్లం, వెల్లుల్లి');
    expect(SLIP_ROWS.some((r) => r.column === 1 && r.section === 'provisions')).toBe(true);
    expect(SLIP_ROWS.some((r) => r.column === 2 && r.section === 'vegetables')).toBe(true);
    expect(SLIP_ROWS.some((r) => r.column === 3 && r.section === 'utensils')).toBe(true);

    const filled = buildFilledSlipData({
      language: 'Telugu',
      ingredients: [
        { name: 'Kurnoolsona_Rice', quantity: 26, unit: 'kg' },
        { name: 'Chicken_Bralier', quantity: 35, unit: 'kg' },
        { name: 'Pasupu', quantity: 0.1, unit: 'kg' },
        { name: 'Oil', quantity: 15, unit: 'l' },
        { name: 'Vijaya_Cream', quantity: 0.5, unit: 'l' },
        { name: 'Kotthimeera_Kattalu', quantity: 10, unit: 'pcs' },
        { name: 'Geedinuka', quantity: 0.5, unit: 'kg' },
        { name: 'Special Truffle Sauce', quantity: 2, unit: 'pcs' },
      ],
      utensilCounts: {
        deksha_60: '1',
        tables_chairs: '18 / 100',
      },
    });

    expect(filled.quantitiesByRowId.kurnool_sona).toBe('26 Kg');
    expect(filled.quantitiesByRowId.chicken_broiler).toBe('35 Kg');
    expect(filled.quantitiesByRowId.pasupu).toBe('100 గ్రా॥');
    expect(filled.quantitiesByRowId.oil).toBe('15 Ltrs');
    expect(filled.quantitiesByRowId.vijaya_cream).toBe('500 ml');
    expect(filled.quantitiesByRowId.kotthimeera).toBe('10');
    expect(filled.quantitiesByRowId.geedinuka_idli).toBe('500 గ్రా॥');
    expect(filled.quantitiesByRowId.deksha_60).toBe('1');
    expect(filled.quantitiesByRowId.tables_chairs).toBe('18 / 100');
    expect(filled.extraItems).toEqual([{ name: 'Special Truffle Sauce', displayQty: '2' }]);
  });

  it('classifies dishes accurately for procedural 3D food and pouring animations', () => {
    const mockRecipe = (name: string, category: string): Recipe => ({
      id: name,
      name,
      category,
      image_url: null,
      per_plate_price: 0,
      base_servings: 300,
      yield_factor: 1,
      prep_notes: null,
      is_active: true,
      created_at: '',
      updated_at: '',
    });

    const butterChicken = classifyDishVisual(mockRecipe('Butter Chicken', 'Main Course'));
    expect(butterChicken).toBe('butter_chicken');
    expect(isLiquidPourKind(butterChicken)).toBe(true);

    const biryani = classifyDishVisual(mockRecipe('Chicken Biryani', 'Rice & Biryani'));
    expect(biryani).toBe('chicken_biryani');
    expect(isRiceKind(biryani)).toBe(true);

    expect(classifyDishVisual(mockRecipe('Rumali Roti', 'Breads'))).toBe('rumali_roti');
    expect(classifyDishVisual(mockRecipe('Bread Halwa', 'Desserts'))).toBe('bread_halwa');
    expect(classifyDishVisual(mockRecipe('Chicken Fry', 'Starters'))).toBe('chicken_fry');
  });
});

