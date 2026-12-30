import { describe, expect, it } from 'vitest';
import {
  assessPaymentRisk,
  computeLocalCoSelections,
  evaluateMarginHealth,
  recommendStaffForEvent,
} from '../recommendations';
import { formatKitchenSheetText, translateTermBuiltIn } from '../cateringTranslations';
import type { StaffAllocation, StaffMember } from '../../types/database';

describe('AI recommendations & catering translations', () => {
  it('learns co-selected dishes and confidence percentages from booking baskets', () => {
    const baskets = [
      [
        { item_name: 'Bagara Rice', category_name: 'Menus' },
        { item_name: 'Mutton Curry', category_name: 'Menus' },
        { item_name: 'Bread Halwa', category_name: 'Menus' },
      ],
      [
        { item_name: 'Bagara Rice', category_name: 'Menus' },
        { item_name: 'Mutton Curry', category_name: 'Menus' },
      ],
      [
        { item_name: 'Chicken Biryani', category_name: 'Menus' },
        { item_name: 'Chicken Fry', category_name: 'Menus' },
      ],
    ];

    const recs = computeLocalCoSelections(baskets, ['Bagara Rice']);
    expect(recs[0].item_name).toBe('Mutton Curry');
    expect(recs[0].co_count).toBe(2);
    expect(recs[0].confidence_pct).toBe(100);
    expect(recs[1].item_name).toBe('Bread Halwa');
    expect(recs[1].confidence_pct).toBe(50);
  });

  it('evaluates package margin health and flags low margins', () => {
    const low = evaluateMarginHealth({ netSelling: 10000, internalCost: 9000, guestCount: 50 });
    expect(low.status).toBe('low');
    expect(low.marginPct).toBe(10);

    const healthy = evaluateMarginHealth({ netSelling: 20000, internalCost: 12000, guestCount: 100 });
    expect(healthy.status).toBe('healthy');
    expect(healthy.perGuestSelling).toBe(200);
  });

  it('recommends conflict-free staff and computes suggested Deksha count', () => {
    const staff: StaffMember[] = [
      {
        id: 's1',
        full_name: 'Raju Master',
        phone: '9999999991',
        email: null,
        photo_path: null,
        language_preference: 'Telugu',
        primary_role: 'Head Cook',
        daily_rate: 1500,
        rate_mode: 'daily_plus_deksha',
        per_deksha_rate: 300,
        per_guest_rate: 0,
        is_active: true,
        notes: null,
        user_id: null,
        created_at: '',
        updated_at: '',
      },
      {
        id: 's2',
        full_name: 'Busy Cook',
        phone: '9999999992',
        email: null,
        photo_path: null,
        language_preference: 'English',
        primary_role: 'Head Cook',
        daily_rate: 1500,
        rate_mode: 'daily',
        per_deksha_rate: 0,
        per_guest_rate: 0,
        is_active: true,
        notes: null,
        user_id: null,
        created_at: '',
        updated_at: '',
      },
    ];
    const allocations: StaffAllocation[] = [
      {
        id: 'a1',
        event_id: 'other-ev',
        staff_id: 's2',
        allocation_date: '2026-12-20',
        role_on_event: 'Head Cook',
        days_worked: 1,
        deksha_count: 5,
        daily_rate_snapshot: 1500,
        rate_mode_snapshot: 'daily',
        per_deksha_rate_snapshot: 0,
        per_guest_rate_snapshot: 0,
        status: 'confirmed',
        conflict_overridden: false,
        override_reason: null,
        created_at: '',
      },
    ];

    const res = recommendStaffForEvent({
      eventDate: '2026-12-20',
      guestCount: 250,
      defaultDekshaRatio: 50,
      staff,
      allAllocations: allocations,
      currentEventId: 'ev1',
    });
    expect(res.suggestedDekshaCount).toBe(5);
    expect(res.candidates[0].staff.id).toBe('s1');
    expect(res.candidates[0].hasConflict).toBe(false);
    expect(res.candidates[1].hasConflict).toBe(true);
  });

  it('assesses payment collection risk for upcoming or overdue bookings', () => {
    const risk = assessPaymentRisk(
      {
        id: 'ev1',
        booking_ref: 'ME-2026-0001',
        title: 'Wedding',
        event_date: '2026-12-14',
        booking_status: 'confirmed',
        net_selling_total: 100000,
        amount_collected: 20000,
        payment_due_date: null,
        customer: null,
      },
      '2026-12-12'
    );
    expect(risk?.riskLevel).toBe('high');
    expect(risk?.balance).toBe(80000);
  });

  it('translates catering dishes and ingredients into Telugu, Hindi, and Urdu', () => {
    expect(translateTermBuiltIn('Allam', 'Telugu', 'ingredient')).toBe('అల్లం');
    expect(translateTermBuiltIn('Chicken Biryani', 'Telugu', 'dish')).toBe('చికెన్ బిర్యానీ');
    expect(translateTermBuiltIn('Mutton', 'Hindi', 'ingredient')).toBe('मटन');
    const sheet = formatKitchenSheetText({
      title: 'Chicken Biryani',
      guestCount: 300,
      language: 'Telugu',
      ingredients: [{ name: 'Basmathi Rice', quantity: 40, unit: 'kg' }],
    });
    expect(sheet).toContain('చికెన్ బిర్యానీ');
    expect(sheet).toContain('బాస్మతి బియ్యం');
  });
});
