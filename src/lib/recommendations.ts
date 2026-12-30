import type { EventRecord, StaffAllocation, StaffMember } from '../types/database';

export interface TrendingItemStat {
  item_name: string;
  category_name: string;
  booking_count: number;
  recent_count: number;
}

export interface CoSelectionStat {
  item_name: string;
  category_name: string;
  co_count: number;
  base_count: number;
  confidence_pct: number;
}

export interface EventTypePairingStat {
  item_name: string;
  category_name: string;
  booking_count: number;
  adoption_pct: number;
}

export interface RecommendationPayload {
  total_bookings_analyzed: number;
  trending_items: TrendingItemStat[];
  co_selections: CoSelectionStat[];
  event_type_pairings: EventTypePairingStat[];
}

/**
 * Computes local association rules (co-selection confidence) from saved booking item sets.
 * Mirrors the server RPC logic for pure unit testing and offline/fallback evaluation.
 */
export function computeLocalCoSelections(
  bookingBaskets: ReadonlyArray<ReadonlyArray<{ item_name: string; category_name: string }>>,
  selectedNames: ReadonlyArray<string>
): CoSelectionStat[] {
  if (selectedNames.length === 0) return [];
  const selectedLower = new Set(selectedNames.map((s) => s.trim().toLowerCase()));

  const matchingBaskets = bookingBaskets.filter((basket) =>
    basket.some((item) => selectedLower.has(item.item_name.trim().toLowerCase()))
  );

  const baseCount = matchingBaskets.length;
  if (baseCount === 0) return [];

  const counts = new Map<string, { item_name: string; category_name: string; co_count: number }>();

  for (const basket of matchingBaskets) {
    const seenInBasket = new Set<string>();
    for (const item of basket) {
      const key = item.item_name.trim().toLowerCase();
      if (selectedLower.has(key) || seenInBasket.has(key)) continue;
      seenInBasket.add(key);

      const cur = counts.get(key);
      if (cur) {
        cur.co_count += 1;
      } else {
        counts.set(key, {
          item_name: item.item_name,
          category_name: item.category_name,
          co_count: 1,
        });
      }
    }
  }

  return Array.from(counts.values())
    .map((entry) => ({
      ...entry,
      base_count: baseCount,
      confidence_pct: Math.round((entry.co_count / baseCount) * 1000) / 10,
    }))
    .sort((a, b) => b.co_count - a.co_count || b.confidence_pct - a.confidence_pct || a.item_name.localeCompare(b.item_name));
}

/**
 * Feature B: Smart Pricing & Profit Margin Advisor.
 */
export function evaluateMarginHealth(params: {
  netSelling: number;
  internalCost: number;
  guestCount: number;
  targetMarginPct?: number;
}): {
  marginPct: number;
  perGuestSelling: number;
  status: 'healthy' | 'tight' | 'low';
  advice: string;
} {
  const { netSelling, internalCost, guestCount, targetMarginPct = 25 } = params;
  const perGuestSelling = guestCount > 0 ? Math.round((netSelling / guestCount) * 100) / 100 : 0;

  if (netSelling <= 0) {
    return {
      marginPct: 0,
      perGuestSelling: 0,
      status: 'tight',
      advice: 'Add priced items or set menu selling rates to calculate package margin.',
    };
  }

  const marginPct = Math.round(((netSelling - internalCost) / netSelling) * 1000) / 10;

  if (internalCost <= 0) {
    return {
      marginPct: 100,
      perGuestSelling,
      status: 'healthy',
      advice: 'No internal cost entered on selected items yet.',
    };
  }

  if (marginPct < 15) {
    return {
      marginPct,
      perGuestSelling,
      status: 'low',
      advice: `Low margin (${marginPct}%). Consider reducing discount or raising selling price toward ${targetMarginPct}% target.`,
    };
  }
  if (marginPct < targetMarginPct) {
    return {
      marginPct,
      perGuestSelling,
      status: 'tight',
      advice: `Tight margin (${marginPct}%). Historical healthy target is ${targetMarginPct}%+.`,
    };
  }
  return {
    marginPct,
    perGuestSelling,
    status: 'healthy',
    advice: `Healthy gross margin (${marginPct}%).`,
  };
}

/**
 * Feature C: Smart Staff & Deksha Crew Recommender.
 */
export function recommendStaffForEvent(params: {
  eventDate: string;
  guestCount: number;
  defaultDekshaRatio: number;
  staff: StaffMember[];
  allAllocations: StaffAllocation[];
  currentEventId: string;
}): {
  suggestedDekshaCount: number;
  candidates: Array<{
    staff: StaffMember;
    hasConflict: boolean;
    pastEventCount: number;
    score: number;
  }>;
} {
  const { eventDate, guestCount, defaultDekshaRatio, staff, allAllocations, currentEventId } = params;
  const safeRatio = Math.max(defaultDekshaRatio || 50, 1);
  const suggestedDekshaCount = Math.max(1, Math.ceil(guestCount / safeRatio));

  const alreadyAssignedIds = new Set(
    allAllocations
      .filter((a) => a.event_id === currentEventId && a.status !== 'cancelled')
      .map((a) => a.staff_id)
  );

  const busyOnDateIds = new Set(
    allAllocations
      .filter(
        (a) =>
          a.allocation_date === eventDate &&
          a.event_id !== currentEventId &&
          a.status !== 'cancelled'
      )
      .map((a) => a.staff_id)
  );

  const pastCountMap = new Map<string, number>();
  for (const a of allAllocations) {
    if (a.status !== 'cancelled') {
      pastCountMap.set(a.staff_id, (pastCountMap.get(a.staff_id) ?? 0) + 1);
    }
  }

  const candidates = staff
    .filter((s) => s.is_active && !alreadyAssignedIds.has(s.id))
    .map((s) => {
      const hasConflict = busyOnDateIds.has(s.id);
      const pastEventCount = pastCountMap.get(s.id) ?? 0;
      const roleBoost =
        s.primary_role.toLowerCase().includes('cook') || s.primary_role.toLowerCase().includes('chef')
          ? 20
          : 5;
      const score = (hasConflict ? -100 : 50) + pastEventCount * 5 + roleBoost;
      return { staff: s, hasConflict, pastEventCount, score };
    })
    .sort((a, b) => b.score - a.score || a.staff.full_name.localeCompare(b.staff.full_name));

  return { suggestedDekshaCount, candidates };
}

/**
 * Feature D: Payment Collection Risk & Reminder Insights.
 */
export function assessPaymentRisk(
  event: Pick<EventRecord, 'id' | 'booking_ref' | 'title' | 'event_date' | 'booking_status' | 'net_selling_total' | 'amount_collected' | 'payment_due_date' | 'customer'>,
  todayStr: string
): {
  riskLevel: 'high' | 'medium' | 'low';
  balance: number;
  collectedPct: number;
  reason: string;
} | null {
  if (event.booking_status === 'cancelled') return null;
  const net = Number(event.net_selling_total ?? 0);
  const collected = Number(event.amount_collected ?? 0);
  if (net <= 0) return null;

  const balance = Math.max(net - collected, 0);
  if (balance <= 0) return null;

  const collectedPct = Math.round((collected / net) * 100);
  const eventMs = new Date(`${event.event_date}T00:00:00`).getTime();
  const todayMs = new Date(`${todayStr}T00:00:00`).getTime();
  const daysUntil = Math.round((eventMs - todayMs) / 86_400_000);

  if (event.payment_due_date && event.payment_due_date < todayStr) {
    return {
      riskLevel: 'high',
      balance,
      collectedPct,
      reason: `Payment deadline passed (${event.payment_due_date}); ${100 - collectedPct}% balance unpaid.`,
    };
  }

  if (daysUntil <= 3 && collectedPct < 50) {
    return {
      riskLevel: 'high',
      balance,
      collectedPct,
      reason: `Event in ${Math.max(daysUntil, 0)} day(s) with only ${collectedPct}% collected.`,
    };
  }

  if (daysUntil <= 10 && collectedPct < 30) {
    return {
      riskLevel: 'medium',
      balance,
      collectedPct,
      reason: `Event in ${daysUntil} days; advance collection is ${collectedPct}%.`,
    };
  }

  return null;
}
