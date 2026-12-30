import { describe, expect, it } from 'vitest';
import {
  buildPaymentReminderMessage,
  buildPaymentReminderUrl,
  formatWhatsAppPhone,
} from '../whatsapp';

describe('whatsapp payment reminders', () => {
  it('prepends 91 for 10-digit Indian phone numbers', () => {
    expect(formatWhatsAppPhone('98765 43210')).toBe('919876543210');
    expect(formatWhatsAppPhone('+91 98765-43210')).toBe('919876543210');
    expect(formatWhatsAppPhone('')).toBe('');
  });

  it('builds a clear reminder message with balance due', () => {
    const msg = buildPaymentReminderMessage({
      businessName: 'MOIN EVENTS',
      customerName: 'Syed Imran',
      customerPhone: '9876543210',
      eventTitle: 'Walima Reception',
      bookingRef: 'ME-2026-0001',
      eventDate: '2026-12-30',
      totalAmount: 150000,
      amountPaid: 50000,
      paymentDueDate: '2026-12-28',
    });
    expect(msg).toContain('Syed Imran');
    expect(msg).toContain('ME-2026-0001');
    expect(msg).toContain('Walima Reception');
    expect(msg).toContain('1,00,000');
    expect(msg).toContain('28 Dec 2026');
  });

  it('returns null URL when customer phone is missing', () => {
    const url = buildPaymentReminderUrl({
      customerName: 'Guest',
      customerPhone: null,
      eventTitle: 'Event',
      bookingRef: 'ME-2026-0002',
      eventDate: '2026-12-30',
      totalAmount: 10000,
      amountPaid: 0,
    });
    expect(url).toBeNull();
  });

  it('encodes message into wa.me URL', () => {
    const url = buildPaymentReminderUrl({
      customerName: 'Aisha',
      customerPhone: '9988776655',
      eventTitle: 'Nikah',
      bookingRef: 'ME-2026-0003',
      eventDate: '2026-12-31',
      totalAmount: 80000,
      amountPaid: 30000,
    });
    expect(url).toMatch(/^https:\/\/wa\.me\/919988776655\?text=/);
    expect(url).toContain('ME-2026-0003');
  });
});
