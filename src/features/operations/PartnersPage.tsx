import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Handshake, Phone, Plus } from 'lucide-react';
import { fetchVendors, upsertVendor } from '../../services/catalogService';
import {
  createPartnerAssignment,
  fetchPartnerAssignments,
  updatePartnerAssignmentStatus,
} from '../../services/operationsFinanceService';
import { fetchEvents } from '../../services/api';
import type { FulfillmentStatus } from '../../types/database';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency, formatDate, getErrorMessage } from '../../lib/formatters';
import { Card, CardContent, CardHeader } from '../../components/ui/Card';
import { Input, Select, Textarea } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';

export function PartnersPage() {
  const queryClient = useQueryClient();
  const { profile, settings, hasPermission } = useAuth();
  const { pushToast } = useToast();

  const canManage = hasPermission('can_manage_vendors');
  const canViewFinancials = hasPermission('can_view_financials');
  const symbol = settings?.currency_symbol ?? '₹';
  const code = settings?.currency_code ?? 'INR';

  const [tab, setTab] = useState<'assignments' | 'vendors'>('assignments');
  const [vendorModalOpen, setVendorModalOpen] = useState(false);
  const [assignModalOpen, setAssignModalOpen] = useState(false);

  // Vendor form
  const [companyName, setCompanyName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [notes, setNotes] = useState('');

  // Assignment form
  const [aEventId, setAEventId] = useState('');
  const [aPartnerId, setAPartnerId] = useState('');
  const [aServiceName, setAServiceName] = useState('');
  const [aCost, setACost] = useState(0);
  const [aStatus, setAStatus] = useState<FulfillmentStatus>('requested');

  const { data: vendors = [] } = useQuery({ queryKey: ['vendors'], queryFn: fetchVendors });
  const { data: assignments = [] } = useQuery({
    queryKey: ['partner_assignments'],
    queryFn: () => fetchPartnerAssignments(),
  });
  const { data: events = [] } = useQuery({
    queryKey: ['events'],
    queryFn: () => fetchEvents(),
  });

  const handleSaveVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await upsertVendor({
        company_name: companyName,
        contact_person: contactPerson,
        phone,
        service_specialty: specialty,
        notes,
      });
      await queryClient.invalidateQueries({ queryKey: ['vendors'] });
      setVendorModalOpen(false);
      setCompanyName('');
      setPhone('');
      pushToast({ kind: 'success', title: 'Partner vendor added (internal only)' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Failed to save partner',
        description: getErrorMessage(err),
      });
    }
  };

  const handleAssignPartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    try {
      await createPartnerAssignment({
        event_id: aEventId || events[0]?.id,
        partner_id: aPartnerId || vendors[0]?.id,
        service_name: aServiceName,
        agreed_cost: aCost,
        confirmation_status: aStatus,
        created_by: profile.id,
      });
      await queryClient.invalidateQueries({ queryKey: ['partner_assignments'] });
      setAssignModalOpen(false);
      setAServiceName('');
      pushToast({ kind: 'success', title: 'Partner service assignment recorded' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Assignment failed',
        description: getErrorMessage(err),
      });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 text-xs">
          <button
            type="button"
            onClick={() => setTab('assignments')}
            className={`rounded-lg px-3 py-1.5 font-medium cursor-pointer ${
              tab === 'assignments' ? 'bg-amber-700 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Event Partner Assignments
          </button>
          <button
            type="button"
            onClick={() => setTab('vendors')}
            className={`rounded-lg px-3 py-1.5 font-medium cursor-pointer ${
              tab === 'vendors' ? 'bg-amber-700 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Internal Partner Directory
          </button>
        </div>

        {canManage && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => setVendorModalOpen(true)}
            >
              Add Partner Vendor
            </Button>
            <Button
              size="sm"
              icon={<Handshake className="h-3.5 w-3.5" />}
              onClick={() => {
                setAEventId(events[0]?.id ?? '');
                setAPartnerId(vendors[0]?.id ?? '');
                setAssignModalOpen(true);
              }}
            >
              Assign Partner to Event
            </Button>
          </div>
        )}
      </div>

      {tab === 'assignments' && (
        <Card>
          <CardHeader
            title="Internal Partner Service Coordination"
            subtitle="Vendor names and partner costs are internal only and never appear in customer-facing MOIN EVENTS documents."
          />
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Event</th>
                  <th className="px-5 py-3">Service</th>
                  <th className="px-5 py-3">Internal Partner</th>
                  {canViewFinancials && <th className="px-5 py-3 text-right">Agreed Cost</th>}
                  <th className="px-5 py-3">Confirmation Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {assignments.map((a) => (
                  <tr key={a.id}>
                    <td className="px-5 py-3 text-xs">
                      <p className="font-semibold">{a.event?.booking_ref}</p>
                      <p className="text-slate-500">{formatDate(a.event?.event_date)}</p>
                    </td>
                    <td className="px-5 py-3 font-medium">{a.service_name}</td>
                    <td className="px-5 py-3 text-xs">
                      <p className="font-semibold">{a.partner?.company_name}</p>
                      <p className="text-slate-500">{a.partner?.phone}</p>
                    </td>
                    {canViewFinancials && (
                      <td className="px-5 py-3 text-right font-mono-num text-xs">
                        {formatCurrency(a.agreed_cost, symbol, code)}
                      </td>
                    )}
                    <td className="px-5 py-3">
                      {canManage ? (
                        <select
                          value={a.confirmation_status}
                          onChange={(e) =>
                            void updatePartnerAssignmentStatus(
                              a.id,
                              e.target.value as FulfillmentStatus
                            ).then(() =>
                              queryClient.invalidateQueries({ queryKey: ['partner_assignments'] })
                            )
                          }
                          className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs"
                        >
                          <option value="unassigned">Unassigned</option>
                          <option value="requested">Requested</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="completed">Completed</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      ) : (
                        <Badge tone={a.confirmation_status === 'confirmed' ? 'emerald' : 'amber'}>
                          {a.confirmation_status}
                        </Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {tab === 'vendors' && (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Partner Company</th>
                  <th className="px-5 py-3">Contact</th>
                  <th className="px-5 py-3">Specialty</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {vendors.map((v) => (
                  <tr key={v.id}>
                    <td className="px-5 py-3 font-semibold">{v.company_name}</td>
                    <td className="px-5 py-3 text-xs">
                      <p>{v.contact_person ?? '—'}</p>
                      <p className="inline-flex items-center gap-1 font-mono-num text-slate-500">
                        <Phone className="h-3 w-3" /> {v.phone}
                      </p>
                    </td>
                    <td className="px-5 py-3 text-xs">{v.service_specialty ?? '—'}</td>
                    <td className="px-5 py-3">
                      <Badge tone={v.is_active ? 'emerald' : 'neutral'}>
                        {v.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      <Modal open={vendorModalOpen} onClose={() => setVendorModalOpen(false)} title="Add Internal Partner">
        <form onSubmit={(e) => void handleSaveVendor(e)} className="space-y-4">
          <Input
            label="Vendor / Partner Name"
            required
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Contact Person"
              value={contactPerson}
              onChange={(e) => setContactPerson(e.target.value)}
            />
            <Input
              label="Phone"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <Input
            label="Service Specialty"
            placeholder="e.g., Stage & Floral Decor, DJ Sound, Photography"
            value={specialty}
            onChange={(e) => setSpecialty(e.target.value)}
          />
          <Textarea label="Internal Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setVendorModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Partner</Button>
          </div>
        </form>
      </Modal>

      <Modal open={assignModalOpen} onClose={() => setAssignModalOpen(false)} title="Assign Partner to Event">
        <form onSubmit={(e) => void handleAssignPartner(e)} className="space-y-4">
          <Select label="Event" value={aEventId} onChange={(e) => setAEventId(e.target.value)}>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.booking_ref} · {ev.title}
              </option>
            ))}
          </Select>
          <Select label="Partner" value={aPartnerId} onChange={(e) => setAPartnerId(e.target.value)}>
            {vendors.map((v) => (
              <option key={v.id} value={v.id}>
                {v.company_name} ({v.service_specialty})
              </option>
            ))}
          </Select>
          <Input
            label="Service Description"
            required
            placeholder="e.g., LED Wall & Truss Lighting"
            value={aServiceName}
            onChange={(e) => setAServiceName(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Agreed Internal Cost"
              type="number"
              min={0}
              value={aCost}
              onChange={(e) => setACost(Number(e.target.value))}
            />
            <Select
              label="Confirmation Status"
              value={aStatus}
              onChange={(e) => setAStatus(e.target.value as FulfillmentStatus)}
            >
              <option value="requested">Requested</option>
              <option value="confirmed">Confirmed</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setAssignModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Assign Partner</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
