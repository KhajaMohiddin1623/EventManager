import { Badge } from '../ui/Badge';
import type { BookingStatus, CateringMode, PaymentStatus } from '../../types/database';

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const toneMap: Record<BookingStatus, 'neutral' | 'emerald' | 'blue' | 'rose'> = {
    draft: 'neutral',
    confirmed: 'emerald',
    completed: 'blue',
    cancelled: 'rose',
  };
  return <Badge tone={toneMap[status]}>{status}</Badge>;
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const toneMap: Record<PaymentStatus, 'neutral' | 'amber' | 'emerald' | 'rose'> = {
    unpaid: 'neutral',
    partial: 'amber',
    paid: 'emerald',
    overdue: 'rose',
  };
  return <Badge tone={toneMap[status]}>{status}</Badge>;
}

const CATERING_MODE_LABELS: Record<CateringMode, string> = {
  cooking_only: 'Cooking',
  catering: 'Catering',
  none: 'Event',
};

export function getCateringModeLabel(mode: CateringMode): string {
  return CATERING_MODE_LABELS[mode];
}

export function CateringModeBadge({ mode }: { mode: CateringMode }) {
  const toneMap: Record<CateringMode, 'amber' | 'purple' | 'blue'> = {
    catering: 'amber',
    cooking_only: 'purple',
    none: 'blue',
  };
  return <Badge tone={toneMap[mode]}>{CATERING_MODE_LABELS[mode]}</Badge>;
}
