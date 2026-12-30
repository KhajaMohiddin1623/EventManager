import { formatCurrency, formatDate } from './formatters';

/**
 * Formats a phone number into digits suitable for https://wa.me/<digits>.
 * Automatically prepends country code "91" for standard 10-digit Indian numbers.
 */
export function formatWhatsAppPhone(rawPhone: string | null | undefined): string {
  if (!rawPhone) return '';
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export interface PaymentReminderParams {
  businessName?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  eventTitle: string;
  bookingRef: string;
  eventDate: string;
  totalAmount: number;
  amountPaid: number;
  paymentDueDate?: string | null;
  currencySymbol?: string;
  currencyCode?: string;
}

export function buildPaymentReminderMessage(params: PaymentReminderParams): string {
  const brand = params.businessName?.trim() || 'MOIN EVENTS';
  const name = params.customerName?.trim() || 'Valued Client';
  const symbol = params.currencySymbol ?? '₹';
  const code = params.currencyCode ?? 'INR';
  const balance = Math.max(Number(params.totalAmount) - Number(params.amountPaid), 0);

  const lines = [
    `Hello ${name},`,
    '',
    `Friendly payment reminder from *${brand}* for your upcoming booking:`,
    `*Event:* ${params.eventTitle} (${params.bookingRef})`,
    `*Event Date:* ${formatDate(params.eventDate)}`,
    `*Total Amount:* ${formatCurrency(params.totalAmount, symbol, code)}`,
    `*Paid So Far:* ${formatCurrency(params.amountPaid, symbol, code)}`,
    `*Balance Due:* *${formatCurrency(balance, symbol, code)}*`,
  ];

  if (params.paymentDueDate) {
    lines.push(`*Due Date:* ${formatDate(params.paymentDueDate)}`);
  }

  lines.push('', 'Please let us know once the payment is completed. Thank you!');
  return lines.join('\n');
}

export function buildPaymentReminderUrl(params: PaymentReminderParams): string | null {
  const phone = formatWhatsAppPhone(params.customerPhone);
  if (!phone) return null;
  const message = buildPaymentReminderMessage(params);
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
