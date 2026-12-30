import { format, parseISO, isValid } from 'date-fns';

/**
 * Returns today's date in the user's local timezone as YYYY-MM-DD
 * (avoids UTC off-by-one bugs around midnight in IST/other timezones).
 */
export function getTodayDateStr(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

/**
 * Extracts a readable message from standard Errors, PostgREST plain error objects,
 * or unknown thrown values.
 */
export function getErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (err instanceof Error && err.message.trim()) return err.message;
  if (typeof err === 'object' && err !== null) {
    const rec = err as { message?: unknown; details?: unknown; hint?: unknown };
    if (typeof rec.message === 'string' && rec.message.trim()) {
      return rec.message;
    }
    if (typeof rec.details === 'string' && rec.details.trim()) {
      return rec.details;
    }
    if (typeof rec.hint === 'string' && rec.hint.trim()) {
      return rec.hint;
    }
  }
  if (typeof err === 'string' && err.trim()) return err;
  return fallback;
}

export function formatCurrency(
  amount: number | null | undefined,
  symbol = '₹',
  code = 'INR'
): string {
  const safe = Number.isFinite(amount) ? Number(amount) : 0;
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: code,
      maximumFractionDigits: 2,
      minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    }).format(safe);
  } catch {
    return `${symbol}${safe.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
  }
}

export function formatDate(dateStr: string | null | undefined, pattern = 'dd MMM yyyy'): string {
  if (!dateStr) return '—';
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return dateStr;
  return format(parsed, pattern);
}

export function formatTime(timeStr: string | null | undefined): string {
  if (!timeStr) return '—';
  const parts = timeStr.split(':');
  if (parts.length < 2) return timeStr;
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return timeStr;
  const period = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${h12}:${String(minutes).padStart(2, '0')} ${period}`;
}

export function normalizePhone(phone: string): string {
  return phone.replace(/[^0-9+]/g, '');
}

const COUNTABLE_UNITS = new Set([
  'pcs',
  'pc',
  'nos',
  'number',
  'pkt',
  'packet',
  'packets',
  'box',
  'boxes',
  'tin',
  'tins',
  'can',
  'cans',
  'bag',
  'bags',
  'bottle',
  'bottles',
  'tray',
  'trays',
  'crate',
  'crates',
  'bunch',
  'bunches',
  'loaf',
  'loaves',
  'set',
  'sets',
  'dabba',
]);

export function isCountableUnit(unit: string | null | undefined): boolean {
  if (!unit) return false;
  return COUNTABLE_UNITS.has(unit.trim().toLowerCase());
}

/**
 * Formats numbers naturally without trailing zeros (e.g. 25.000 -> "25", 2.500 -> "2.5").
 * Uses Indian digit grouping for values >= 1000.
 */
export function formatNumber(value: number | null | undefined, maxDecimals = 2): string {
  const safe = Number.isFinite(value) ? Number(value) : 0;
  const rounded =
    maxDecimals <= 0
      ? Math.round(safe)
      : Math.round(safe * Math.pow(10, maxDecimals)) / Math.pow(10, maxDecimals);
  return rounded.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: Math.max(0, maxDecimals),
  });
}

/**
 * Formats a physical stock, recipe, or purchase quantity naturally:
 * - Countable items (pcs, bag, bottle, tray, pkt, tin, box, etc.): always whole numbers.
 * - Sub-units (g, ml): whole numbers (no 500.25 g).
 * - Weight/volume (kg, l): preserves meaningful decimals up to maxDecimals (default 2), strips trailing zeros.
 * - Optional smartSubUnit: displays < 1 kg as g and < 1 l as ml (e.g., 0.7 l -> "700 ml", 0.05 kg -> "50 g").
 */
export function formatQuantity(
  qty: number | null | undefined,
  unit: string,
  options?: { smartSubUnit?: boolean; maxDecimals?: number; uppercaseLitre?: boolean }
): string {
  const safe = Number.isFinite(qty) ? Number(qty) : 0;
  const rawUnit = unit.trim();
  const u = rawUnit.toLowerCase();

  if (options?.smartSubUnit && safe > 0 && Math.abs(safe) < 1) {
    if (u === 'kg') {
      return `${formatNumber(Math.round(safe * 1000), 0)} g`;
    }
    if (u === 'l' || u === 'litre' || u === 'liter') {
      return `${formatNumber(Math.round(safe * 1000), 0)} ml`;
    }
  }

  const displayUnit =
    options?.uppercaseLitre && (u === 'l' || u === 'litre' || u === 'liter') ? 'L' : rawUnit;

  if (isCountableUnit(u) || u === 'g' || u === 'ml') {
    return `${formatNumber(Math.round(safe), 0)} ${displayUnit}`.trim();
  }

  const decimals = options?.maxDecimals ?? 2;
  return `${formatNumber(safe, decimals)} ${displayUnit}`.trim();
}

export function pluralizePurchaseUnit(unitLabel: string, count: number): string {
  const label = unitLabel.trim();
  if (!label) return count === 1 ? 'unit' : 'units';
  const lower = label.toLowerCase();
  // Metric/unit abbreviations are invariant
  if (['kg', 'g', 'l', 'ml', 'pcs', 'nos', 'set', 'ltr', 'ltrs'].includes(lower)) {
    return lower === 'l' ? 'L' : label;
  }
  if (count === 1) return label;
  if (lower.endsWith('s')) return label;
  if (lower === 'box') return `${label}es`;
  if (lower === 'loaf') return `${label.slice(0, -1)}ves`;
  if (lower === 'bunch') return `${label}es`;
  return `${label}s`;
}
