import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, MessageCircle, Plus, Sparkles, Trash2 } from 'lucide-react';
import {
  deleteCustomerPayment,
  fetchCustomerPayments,
  recordCustomerPayment,
} from '../../services/operationsFinanceService';
import { fetchEvents } from '../../services/api';
import type { CustomerPayment, EventRecord } from '../../types/database';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency, formatDate, getErrorMessage, getTodayDateStr } from '../../lib/formatters';
import { buildPaymentReminderUrl } from '../../lib/whatsapp';
import { invokeAiAssistant } from '../../services/aiService';
import { Card, CardContent } from '../../components/ui/Card';
import { Input, Select, Textarea } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';

export function PaymentsPage({
  fixedEventId,
  fixedCustomerId,
  fixedEvent,
  allowRecord = false,
}: {
  fixedEventId?: string;
  fixedCustomerId?: string;
  fixedEvent?: EventRecord;
  allowRecord?: boolean;
}) {
  const queryClient = useQueryClient();
  const { profile, settings, hasPermission } = useAuth();
  const { pushToast } = useToast();

  const canRecord = allowRecord || hasPermission('can_record_payments');
  const canDelete = hasPermission('can_delete_financial_records');
  const symbol = settings?.currency_symbol ?? '₹';
  const code = settings?.currency_code ?? 'INR';

  const [modalOpen, setModalOpen] = useState(false);
  const [aiReminderEvent, setAiReminderEvent] = useState<EventRecord | null>(null);
  const [aiReminderLang, setAiReminderLang] = useState<'English' | 'Telugu' | 'Hindi' | 'Urdu'>('English');
  const [aiReminderText, setAiReminderText] = useState('');
  const [draftingAiReminder, setDraftingAiReminder] = useState(false);
  const [eventId, setEventId] = useState(fixedEventId ?? '');
  const [amount, setAmount] = useState(0);
  const [paymentDate, setPaymentDate] = useState(() => getTodayDateStr());
  const [method, setMethod] = useState<CustomerPayment['payment_method']>('upi');
  const [refNo, setRefNo] = useState('');
  const [notes, setNotes] = useState('');

  const { data: payments = [] } = useQuery({
    queryKey: ['customer_payments', fixedEventId ?? 'all'],
    queryFn: () => fetchCustomerPayments(fixedEventId),
  });
  const { data: events = [] } = useQuery({
    queryKey: ['events'],
    queryFn: () => fetchEvents(),
    enabled: !fixedEventId,
  });

  const totalCollected = payments.reduce((acc, p) => acc + Number(p.amount), 0);
  const fixedBalance = fixedEvent
    ? Math.max(Number(fixedEvent.net_selling_total) - Number(fixedEvent.amount_collected), 0)
    : 0;
  const fixedReminderUrl =
    fixedEvent && fixedBalance > 0
      ? buildPaymentReminderUrl({
          businessName: settings?.business_name,
          customerName: fixedEvent.customer?.full_name,
          customerPhone: fixedEvent.customer?.phone,
          eventTitle: fixedEvent.title,
          bookingRef: fixedEvent.booking_ref,
          eventDate: fixedEvent.event_date,
          totalAmount: Number(fixedEvent.net_selling_total),
          amountPaid: Number(fixedEvent.amount_collected),
          paymentDueDate: fixedEvent.payment_due_date,
          currencySymbol: symbol,
          currencyCode: code,
        })
      : null;

  const eventsWithBalance = !fixedEventId
    ? events.filter(
        (ev) =>
          ev.booking_status !== 'cancelled' &&
          Number(ev.net_selling_total) - Number(ev.amount_collected) > 0 &&
          Boolean(ev.customer?.phone)
      )
    : [];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const chosenEventId = fixedEventId || eventId || events[0]?.id;
    const chosenEvent = events.find((ev) => ev.id === chosenEventId);
    const customerId = fixedCustomerId || chosenEvent?.customer_id;
    if (!chosenEventId || !customerId) return;

    try {
      await recordCustomerPayment({
        event_id: chosenEventId,
        customer_id: customerId,
        amount,
        payment_date: paymentDate,
        payment_method: method,
        reference_no: refNo,
        notes,
        recorded_by: profile.id,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['customer_payments'] }),
        queryClient.invalidateQueries({ queryKey: ['events'] }),
        queryClient.invalidateQueries({ queryKey: ['event', chosenEventId] }),
      ]);
      setModalOpen(false);
      setAmount(0);
      setRefNo('');
      pushToast({ kind: 'success', title: 'Payment receipt recorded & booking balance updated' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Payment failed',
        description: getErrorMessage(err),
      });
    }
  };

  const handleDraftAiReminder = async (ev: EventRecord, lang: 'English' | 'Telugu' | 'Hindi' | 'Urdu') => {
    setDraftingAiReminder(true);
    try {
      const bal = Math.max(Number(ev.net_selling_total) - Number(ev.amount_collected), 0);
      const text = await invokeAiAssistant({
        action: 'draft_payment_reminder',
        targetLanguage: lang,
        reminderContext: {
          businessName: settings?.business_name || 'MOIN EVENTS',
          customerName: ev.customer?.full_name || 'Valued Client',
          bookingRef: ev.booking_ref,
          eventTitle: ev.title,
          eventDate: formatDate(ev.event_date),
          balanceDue: formatCurrency(bal, symbol, code),
          dueDate: ev.payment_due_date ? formatDate(ev.payment_due_date) : null,
        },
      });
      setAiReminderText(text);
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'AI draft failed',
        description: getErrorMessage(err),
      });
    } finally {
      setDraftingAiReminder(false);
    }
  };

  const openAiReminderModal = (ev: EventRecord) => {
    setAiReminderEvent(ev);
    setAiReminderText('');
    void handleDraftAiReminder(ev, aiReminderLang);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm">
          Total Collected Receipts:{' '}
          <strong className="font-mono-num text-emerald-700 dark:text-emerald-400">
            {formatCurrency(totalCollected, symbol, code)}
          </strong>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {fixedEvent && (
            <Button
              size="sm"
              variant="secondary"
              icon={<Sparkles className="h-4 w-4" />}
              onClick={() => openAiReminderModal(fixedEvent)}
            >
              AI Message
            </Button>
          )}
          {fixedReminderUrl && (
            <Button
              size="sm"
              variant="outline"
              icon={<MessageCircle className="h-4 w-4 text-emerald-600" />}
              onClick={() => window.open(fixedReminderUrl, '_blank', 'noopener,noreferrer')}
            >
              Send Payment Reminder (WhatsApp)
            </Button>
          )}
          {canRecord && (
            <Button
              size="sm"
              icon={<Plus className="h-4 w-4" />}
              onClick={() => {
                setEventId(fixedEventId ?? events[0]?.id ?? '');
                setModalOpen(true);
              }}
            >
              Record Customer Payment
            </Button>
          )}
        </div>
      </div>

      {!fixedEventId && eventsWithBalance.length > 0 && (
        <Card>
          <CardContent className="space-y-2.5 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Pending Balances — One-Click WhatsApp Reminders
            </p>
            <div className="divide-y divide-[var(--border-subtle)]">
              {eventsWithBalance.map((ev) => {
                const bal = Math.max(Number(ev.net_selling_total) - Number(ev.amount_collected), 0);
                const url = buildPaymentReminderUrl({
                  businessName: settings?.business_name,
                  customerName: ev.customer?.full_name,
                  customerPhone: ev.customer?.phone,
                  eventTitle: ev.title,
                  bookingRef: ev.booking_ref,
                  eventDate: ev.event_date,
                  totalAmount: Number(ev.net_selling_total),
                  amountPaid: Number(ev.amount_collected),
                  paymentDueDate: ev.payment_due_date,
                  currencySymbol: symbol,
                  currencyCode: code,
                });
                return (
                  <div
                    key={ev.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[var(--text-primary)]">
                        {ev.booking_ref} · {ev.title}
                      </p>
                      <p className="text-[var(--text-muted)]">
                        {ev.customer?.full_name} · Due{' '}
                        <strong className="font-mono-num text-champagne-700 dark:text-champagne-300">
                          {formatCurrency(bal, symbol, code)}
                        </strong>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<Sparkles className="h-3.5 w-3.5" />}
                        onClick={() => openAiReminderModal(ev)}
                      >
                        AI Message
                      </Button>
                      {url && (
                        <Button
                          size="sm"
                          variant="outline"
                          icon={<MessageCircle className="h-3.5 w-3.5 text-emerald-600" />}
                          onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}
                        >
                          WhatsApp Reminder
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {payments.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-500">No payment receipts recorded yet.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 dark:border-stone-800 bg-slate-50/70 dark:bg-stone-950/40 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Booking &amp; Customer</th>
                  <th className="px-5 py-3">Method &amp; Ref</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  {canDelete && <th className="px-5 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-stone-800">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-3 text-xs">{formatDate(p.payment_date)}</td>
                    <td className="px-5 py-3 text-xs">
                      <p className="font-semibold">{p.event?.booking_ref}</p>
                      <p className="text-slate-500">{p.customer?.full_name}</p>
                    </td>
                    <td className="px-5 py-3 text-xs">
                      <Badge tone="emerald">{p.payment_method.replace('_', ' ')}</Badge>
                      {p.reference_no && (
                        <span className="ml-2 font-mono-num text-slate-500">{p.reference_no}</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right font-mono-num text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      {formatCurrency(p.amount, symbol, code)}
                    </td>
                    {canDelete && (
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            void deleteCustomerPayment(p.id).then(() => {
                              void queryClient.invalidateQueries({ queryKey: ['customer_payments'] });
                              void queryClient.invalidateQueries({ queryKey: ['events'] });
                            })
                          }
                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record Customer Payment Receipt">
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          {!fixedEventId && (
            <Select label="Event Booking" value={eventId} onChange={(e) => setEventId(e.target.value)}>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.booking_ref} · {ev.customer?.full_name ?? ev.title}
                </option>
              ))}
            </Select>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Amount Received"
              type="number"
              min={1}
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
            />
            <Input
              label="Payment Date"
              type="date"
              required
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Method"
              value={method}
              onChange={(e) => setMethod(e.target.value as CustomerPayment['payment_method'])}
            >
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="card">Card</option>
              <option value="cheque">Cheque</option>
            </Select>
            <Input
              label="Transaction Ref (Optional)"
              value={refNo}
              onChange={(e) => setRefNo(e.target.value)}
            />
          </div>
          <Input label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Payment</Button>
          </div>
        </form>
      </Modal>
      <Modal
        open={Boolean(aiReminderEvent)}
        onClose={() => setAiReminderEvent(null)}
        title="AI WhatsApp Payment Reminder"
        subtitle={
          aiReminderEvent
            ? `${aiReminderEvent.booking_ref} · ${aiReminderEvent.customer?.full_name ?? 'Client'}`
            : undefined
        }
      >
        {aiReminderEvent && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex-1 min-w-[140px]">
                <Select
                  label="Message Language"
                  value={aiReminderLang}
                  onChange={(e) => {
                    const lang = e.target.value as 'English' | 'Telugu' | 'Hindi' | 'Urdu';
                    setAiReminderLang(lang);
                    void handleDraftAiReminder(aiReminderEvent, lang);
                  }}
                >
                  <option value="English">English</option>
                  <option value="Telugu">Telugu (తెలుగు)</option>
                  <option value="Hindi">Hindi (हिन्दी)</option>
                  <option value="Urdu">Urdu (اردو)</option>
                </Select>
              </div>
              <Button
                type="button"
                variant="secondary"
                loading={draftingAiReminder}
                icon={<Sparkles className="h-3.5 w-3.5" />}
                onClick={() => void handleDraftAiReminder(aiReminderEvent, aiReminderLang)}
              >
                Regenerate
              </Button>
            </div>

            <Textarea
              label="Editable WhatsApp Message"
              rows={6}
              placeholder={draftingAiReminder ? 'Gemini AI is drafting your message...' : 'Message text...'}
              value={aiReminderText}
              onChange={(e) => setAiReminderText(e.target.value)}
            />

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                icon={<Copy className="h-3.5 w-3.5" />}
                disabled={!aiReminderText.trim()}
                onClick={() => {
                  void navigator.clipboard.writeText(aiReminderText);
                  pushToast({ kind: 'success', title: 'Copied message' });
                }}
              >
                Copy
              </Button>
              {aiReminderEvent.customer?.phone && (
                <Button
                  type="button"
                  icon={<MessageCircle className="h-3.5 w-3.5" />}
                  disabled={!aiReminderText.trim()}
                  onClick={() => {
                    const digits = aiReminderEvent.customer!.phone.replace(/\D/g, '');
                    const phone = digits.length === 10 ? `91${digits}` : digits;
                    window.open(
                      `https://wa.me/${phone}?text=${encodeURIComponent(aiReminderText)}`,
                      '_blank',
                      'noopener,noreferrer'
                    );
                  }}
                >
                  Send on WhatsApp
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
