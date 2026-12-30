import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import {
  createExpense,
  deleteExpense,
  fetchExpenses,
} from '../../services/operationsFinanceService';
import { fetchEvents } from '../../services/api';
import type { ExpenseRecord } from '../../types/database';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency, formatDate, getErrorMessage, getTodayDateStr } from '../../lib/formatters';
import { Card, CardContent } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';

export function ExpensesPage({
  fixedEventId,
  allowEdit = false,
}: {
  fixedEventId?: string;
  allowEdit?: boolean;
}) {
  const queryClient = useQueryClient();
  const { profile, settings, hasPermission } = useAuth();
  const { pushToast } = useToast();

  const canRecord = allowEdit || hasPermission('can_record_payments');
  const canDelete = hasPermission('can_delete_financial_records');
  const symbol = settings?.currency_symbol ?? '₹';
  const code = settings?.currency_code ?? 'INR';

  const [modalOpen, setModalOpen] = useState(false);
  const [eventId, setEventId] = useState(fixedEventId ?? '');
  const [category, setCategory] = useState<ExpenseRecord['category']>('catering');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState(0);
  const [expenseDate, setExpenseDate] = useState(() => getTodayDateStr());
  const [paidTo, setPaidTo] = useState('');
  const [method, setMethod] = useState('cash');

  const { data: expenses = [] } = useQuery({
    queryKey: ['expenses', fixedEventId ?? 'all'],
    queryFn: () => fetchExpenses(fixedEventId),
  });
  const { data: events = [] } = useQuery({
    queryKey: ['events'],
    queryFn: () => fetchEvents(),
    enabled: !fixedEventId,
  });

  const total = expenses.reduce((acc, e) => acc + Number(e.amount), 0);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    try {
      await createExpense({
        event_id: fixedEventId || eventId || null,
        category,
        description,
        amount,
        expense_date: expenseDate,
        paid_to: paidTo,
        payment_method: method,
        recorded_by: profile.id,
      });
      await queryClient.invalidateQueries({ queryKey: ['expenses'] });
      setModalOpen(false);
      setDescription('');
      setAmount(0);
      pushToast({ kind: 'success', title: 'Expense recorded' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not record expense',
        description: getErrorMessage(err),
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm">
          Total Recorded Expenses:{' '}
          <strong className="font-mono-num">{formatCurrency(total, symbol, code)}</strong>
        </div>
        {canRecord && (
          <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setModalOpen(true)}>
            Record Expense
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {expenses.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-500">No expenses recorded yet.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Description</th>
                  <th className="px-5 py-3">Event</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  {canDelete && <th className="px-5 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {expenses.map((ex) => (
                  <tr key={ex.id}>
                    <td className="px-5 py-3 text-xs">{formatDate(ex.expense_date)}</td>
                    <td className="px-5 py-3">
                      <Badge tone="neutral">{ex.category}</Badge>
                    </td>
                    <td className="px-5 py-3 text-xs">
                      <p className="font-medium">{ex.description}</p>
                      {ex.paid_to && <p className="text-slate-500">Paid to: {ex.paid_to}</p>}
                    </td>
                    <td className="px-5 py-3 text-xs">{ex.event?.booking_ref ?? 'Overhead'}</td>
                    <td className="px-5 py-3 text-right font-mono-num text-xs font-semibold">
                      {formatCurrency(ex.amount, symbol, code)}
                    </td>
                    {canDelete && (
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            void deleteExpense(ex.id).then(() =>
                              queryClient.invalidateQueries({ queryKey: ['expenses'] })
                            )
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record Expense">
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          {!fixedEventId && (
            <Select label="Event (Optional)" value={eventId} onChange={(e) => setEventId(e.target.value)}>
              <option value="">General Business Overhead</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.booking_ref} · {ev.title}
                </option>
              ))}
            </Select>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseRecord['category'])}
            >
              <option value="catering">Catering</option>
              <option value="ingredients">Ingredients</option>
              <option value="partner">Partner Service</option>
              <option value="staff">Staff</option>
              <option value="transport">Transport</option>
              <option value="materials">Materials</option>
              <option value="utilities">Utilities</option>
              <option value="other">Other</option>
            </Select>
            <Input
              label="Expense Date"
              type="date"
              required
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
            />
          </div>
          <Input
            label="Description"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Amount"
              type="number"
              min={1}
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
            />
            <Select label="Payment Method" value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="card">Card</option>
            </Select>
          </div>
          <Input label="Paid To (Optional)" value={paidTo} onChange={(e) => setPaidTo(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Expense</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
