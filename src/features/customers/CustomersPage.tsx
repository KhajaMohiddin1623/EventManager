import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Edit2, Eye, Phone, Plus, Search, Users } from 'lucide-react';
import { fetchCustomers, fetchEvents, upsertCustomer } from '../../services/api';
import type { Customer } from '../../types/database';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency, formatDate } from '../../lib/formatters';
import { Card, CardContent } from '../../components/ui/Card';
import { Input, Textarea } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { EmptyState } from '../../components/ui/EmptyState';
import { useToast } from '../../components/ui/Toast';
import { BookingStatusBadge, PaymentStatusBadge } from '../../components/shared/StatusBadges';

const customerSchema = z.object({
  full_name: z.string().min(2, 'Full name is required'),
  phone: z.string().min(7, 'Phone number is required'),
  email: z.string().email('Enter a valid email').optional().or(z.literal('')),
  address: z.string().optional(),
  notes: z.string().optional(),
});

type CustomerFormValues = z.infer<typeof customerSchema>;

export function CustomersPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { profile, settings, hasPermission } = useAuth();
  const { pushToast } = useToast();

  const [search, setSearch] = useState('');
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [viewingCustomer, setViewingCustomer] = useState<Customer | null>(null);
  const [saving, setSaving] = useState(false);

  const symbol = settings?.currency_symbol ?? '₹';
  const code = settings?.currency_code ?? 'INR';

  const { data: customers = [], isLoading } = useQuery({
    queryKey: ['customers', search],
    queryFn: () => fetchCustomers(search),
  });

  const { data: events = [] } = useQuery({
    queryKey: ['events'],
    queryFn: () => fetchEvents(),
  });

  const statsByCustomer = useMemo(() => {
    const map = new Map<
      string,
      { count: number; totalBusiness: number; collected: number; events: typeof events }
    >();
    for (const ev of events) {
      const entry = map.get(ev.customer_id) ?? {
        count: 0,
        totalBusiness: 0,
        collected: 0,
        events: [],
      };
      entry.count += 1;
      if (ev.booking_status !== 'cancelled') {
        entry.totalBusiness += Number(ev.net_selling_total ?? 0);
        entry.collected += Number(ev.amount_collected ?? 0);
      }
      entry.events.push(ev);
      map.set(ev.customer_id, entry);
    }
    return map;
  }, [events]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CustomerFormValues>({
    resolver: zodResolver(customerSchema),
  });

  const openCreateModal = () => {
    setEditingCustomer(null);
    reset({ full_name: '', phone: '', email: '', address: '', notes: '' });
    setFormModalOpen(true);
  };

  const openEditModal = (c: Customer) => {
    setEditingCustomer(c);
    reset({
      full_name: c.full_name,
      phone: c.phone,
      email: c.email ?? '',
      address: c.address ?? '',
      notes: c.notes ?? '',
    });
    setFormModalOpen(true);
  };

  const onSubmit = handleSubmit(async (values) => {
    setSaving(true);
    try {
      await upsertCustomer({
        id: editingCustomer?.id,
        full_name: values.full_name,
        phone: values.phone,
        email: values.email || null,
        address: values.address || null,
        notes: values.notes || null,
        created_by: profile?.id,
      });
      await queryClient.invalidateQueries({ queryKey: ['customers'] });
      pushToast({
        kind: 'success',
        title: editingCustomer ? 'Customer updated' : 'Customer created',
      });
      setFormModalOpen(false);
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Failed to save customer',
        description: err instanceof Error ? err.message : 'Database error',
      });
    } finally {
      setSaving(false);
    }
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search customers by name or phone..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {hasPermission('can_create_bookings') && (
          <Button icon={<Plus className="h-4 w-4" />} onClick={openCreateModal}>
            Add Customer
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {isLoading ? (
            <div className="p-10 text-center text-sm text-slate-500">Loading customers...</div>
          ) : customers.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Users className="h-6 w-6" />}
                title="No customers found"
                description="Create a customer record or add one directly while creating a Quick Booking."
                action={
                  hasPermission('can_create_bookings') ? (
                    <Button icon={<Plus className="h-4 w-4" />} onClick={openCreateModal}>
                      Add Customer
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Phone</th>
                  <th className="px-5 py-3">Bookings</th>
                  <th className="px-5 py-3 text-right">Total Business</th>
                  <th className="px-5 py-3 text-right">Outstanding</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {customers.map((c) => {
                  const st = statsByCustomer.get(c.id);
                  const outstanding = Math.max((st?.totalBusiness ?? 0) - (st?.collected ?? 0), 0);
                  return (
                    <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="px-5 py-3">
                        <p className="font-semibold text-slate-900 dark:text-white">{c.full_name}</p>
                        {c.email && <p className="text-xs text-slate-500">{c.email}</p>}
                      </td>
                      <td className="px-5 py-3 font-mono-num text-xs">
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          {c.phone}
                        </span>
                      </td>
                      <td className="px-5 py-3 font-mono-num text-xs">{st?.count ?? 0}</td>
                      <td className="px-5 py-3 text-right font-mono-num text-xs">
                        {formatCurrency(st?.totalBusiness ?? 0, symbol, code)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono-num text-xs font-semibold text-amber-700 dark:text-amber-400">
                        {formatCurrency(outstanding, symbol, code)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={<Eye className="h-3.5 w-3.5" />}
                            onClick={() => setViewingCustomer(c)}
                          >
                            History
                          </Button>
                          {hasPermission('can_edit_bookings') && (
                            <Button
                              variant="ghost"
                              size="sm"
                              icon={<Edit2 className="h-3.5 w-3.5" />}
                              onClick={() => openEditModal(c)}
                            >
                              Edit
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Add/Edit Customer Modal */}
      <Modal
        open={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingCustomer ? 'Edit Customer' : 'New Customer'}
        subtitle="Duplicate phone numbers are prevented automatically."
      >
        <form onSubmit={(e) => void onSubmit(e)} className="space-y-4">
          <Input
            label="Full Name"
            required
            error={errors.full_name?.message}
            {...register('full_name')}
          />
          <Input
            label="Phone Number"
            required
            error={errors.phone?.message}
            {...register('phone')}
          />
          <Input label="Email (Optional)" type="email" error={errors.email?.message} {...register('email')} />
          <Input label="Address (Optional)" {...register('address')} />
          <Textarea label="Notes" {...register('notes')} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setFormModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editingCustomer ? 'Save Changes' : 'Create Customer'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Customer History Modal */}
      <Modal
        open={Boolean(viewingCustomer)}
        onClose={() => setViewingCustomer(null)}
        title={viewingCustomer?.full_name ?? 'Customer History'}
        subtitle={viewingCustomer ? `${viewingCustomer.phone} · Added ${formatDate(viewingCustomer.created_at)}` : undefined}
        maxWidthClass="max-w-2xl"
      >
        {viewingCustomer && (
          <div className="space-y-4">
            {viewingCustomer.address && (
              <p className="text-xs text-slate-600 dark:text-slate-300">
                <strong>Address:</strong> {viewingCustomer.address}
              </p>
            )}
            {viewingCustomer.notes && (
              <p className="text-xs text-slate-600 dark:text-slate-300">
                <strong>Notes:</strong> {viewingCustomer.notes}
              </p>
            )}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Event History
              </h4>
              {(statsByCustomer.get(viewingCustomer.id)?.events ?? []).length === 0 ? (
                <p className="text-xs text-slate-500">No bookings recorded for this customer yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                  {(statsByCustomer.get(viewingCustomer.id)?.events ?? []).map((ev) => (
                    <div
                      key={ev.id}
                      onClick={() => {
                        setViewingCustomer(null);
                        navigate(`/events/${ev.id}`);
                      }}
                      className="flex flex-wrap items-center justify-between gap-3 p-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
                    >
                      <div>
                        <p className="text-sm font-semibold">
                          <span className="font-mono-num text-xs text-amber-700 dark:text-amber-400 mr-2">
                            {ev.booking_ref}
                          </span>
                          {ev.event_type_name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatDate(ev.event_date)} · {ev.venue_name} · {ev.guest_count} guests
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <BookingStatusBadge status={ev.booking_status} />
                        <PaymentStatusBadge status={ev.payment_status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
