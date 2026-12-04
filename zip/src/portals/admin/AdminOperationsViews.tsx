import React, { useState } from 'react';
import { Plus, Search, PackagePlus, History } from 'lucide-react';
import { useVsms } from '../../context/VsmsContext';
import { formatInr, formatInrFixed, StatusBadge } from '../../components/StatusBadge';
import { VehicleType } from '../../types/vsms';

const ADMIN_SLOTS = ['10:00 AM IST', '12:30 PM IST', '03:00 PM IST', '05:00 PM IST'];

export function AdminBookingsView({ onCheckIn }: { onCheckIn: (bookingId: string) => void }) {
  const {
    activeGarage,
    bookings,
    customers,
    vehicles,
    services,
    createBooking,
    rescheduleBooking,
    cancelBooking,
    markBookingNoShow,
  } = useVsms();
  const garageBookings = bookings.filter((b) => b.garageId === activeGarage.id);
  const garageServices = services.filter((s) => s.garageId === activeGarage.id && s.active);

  const [statusFilter, setStatusFilter] = useState<'all' | 'Confirmed' | 'Checked-in' | 'Completed' | 'closed'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [slotSummaryDate, setSlotSummaryDate] = useState('2026-12-03');

  const [showNew, setShowNew] = useState(false);
  const [custId, setCustId] = useState(customers[0]?.id || '');
  const [vehId, setVehId] = useState('');
  const [pickedSvcIds, setPickedSvcIds] = useState<string[]>([]);
  const [date, setDate] = useState('2026-12-03');
  const [slot, setSlot] = useState('03:00 PM IST');
  const [notes, setNotes] = useState('');
  const [err, setErr] = useState('');

  // Inline reschedule / cancel state per booking row
  const [reschedId, setReschedId] = useState<string | null>(null);
  const [reschedDate, setReschedDate] = useState('2026-12-04');
  const [reschedSlot, setReschedSlot] = useState('10:00 AM IST');
  const [reschedNote, setReschedNote] = useState('');

  const [cancelId, setCancelId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [rowError, setRowError] = useState('');

  const selectedCustomerVehicles = vehicles.filter((v) => v.customerId === custId && !v.archived);
  const effectiveVehId =
    selectedCustomerVehicles.some((v) => v.id === vehId)
      ? vehId
      : selectedCustomerVehicles[0]?.id || '';
  const selectedVeh = vehicles.find((v) => v.id === effectiveVehId);

  const compatibleServices = garageServices.filter(
    (s) => !selectedVeh || s.vehicleType === 'both' || s.vehicleType === selectedVeh.type
  );

  const togglePickedService = (id: string) => {
    setPickedSvcIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleCreate = (e: React.FormEvent, checkInImmediately = false) => {
    e.preventDefault();
    setErr('');
    const effectiveServices =
      pickedSvcIds.length > 0 ? pickedSvcIds : compatibleServices[0] ? [compatibleServices[0].id] : [];
    const r = createBooking({
      garageId: activeGarage.id,
      customerId: custId,
      vehicleId: effectiveVehId,
      serviceIds: effectiveServices,
      date,
      slotTime: slot,
      notes,
      source: 'Admin',
    });
    if (!r.ok) {
      setErr(r.message);
      return;
    }
    setShowNew(false);
    setPickedSvcIds([]);
    setNotes('');
    if (checkInImmediately && r.id) {
      onCheckIn(r.id);
    }
  };

  const filteredBookings = garageBookings.filter((b) => {
    if (statusFilter === 'Confirmed' && b.status !== 'Confirmed') return false;
    if (statusFilter === 'Checked-in' && b.status !== 'Checked-in') return false;
    if (statusFilter === 'Completed' && b.status !== 'Completed') return false;
    if (statusFilter === 'closed' && b.status !== 'Cancelled' && b.status !== 'No-show') return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const c = customers.find((x) => x.id === b.customerId);
      const v = vehicles.find((x) => x.id === b.vehicleId);
      return (
        b.bookingCode.toLowerCase().includes(q) ||
        (c?.name.toLowerCase().includes(q) ?? false) ||
        (v?.registrationNumber.toLowerCase().includes(q) ?? false)
      );
    }
    return true;
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-2xl font-bold">Bookings calendar & list</h1>
          <p className="text-sm text-light-on-surface-variant">
            Manage online and phone/walk-in bookings at {activeGarage.name} ({activeGarage.baysCapacity} service bays)
          </p>
        </div>
        <button
          type="button"
          disabled={activeGarage.subscriptionStatus === 'Suspended'}
          onClick={() => {
            setErr('');
            setShowNew(!showNew);
          }}
          className="min-h-[44px] px-4 rounded-lg bg-light-primary text-light-on-primary text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50"
        >
          <Plus className="w-4 h-4" /> New phone / walk-in booking
        </button>
      </div>

      {/* Live Daily Bay Slot Capacity Bar */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-light-on-surface-variant">
            Bay Slot Capacity
          </span>
          <input
            type="date"
            value={slotSummaryDate}
            onChange={(e) => setSlotSummaryDate(e.target.value)}
            className="min-h-[34px] px-2.5 rounded-lg border border-light-outline-variant font-mono text-xs bg-white"
          />
        </div>
        {activeGarage.holidays.includes(slotSummaryDate) ? (
          <p className="text-xs font-semibold text-warning">
            {slotSummaryDate} is configured as a garage holiday. No slots open.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {ADMIN_SLOTS.map((sTime) => {
              const used = garageBookings.filter(
                (b) => b.date === slotSummaryDate && b.slotTime === sTime && b.status !== 'Cancelled' && b.status !== 'No-show'
              ).length;
              const open = Math.max(0, activeGarage.baysCapacity - used);
              return (
                <div
                  key={sTime}
                  className="px-3 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant/60 flex items-center justify-between gap-2"
                >
                  <span className="font-mono text-xs font-semibold text-light-on-surface">{sTime}</span>
                  <span
                    className={`font-mono text-xs font-bold tabular-nums ${
                      open === 0 ? 'text-light-error' : 'text-light-secondary'
                    }`}
                  >
                    {used}/{activeGarage.baysCapacity} booked
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {showNew && (
        <form
          onSubmit={(e) => handleCreate(e, false)}
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col gap-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-base font-semibold">Create booking (Source: Admin)</h2>
            <button
              type="button"
              onClick={() => setShowNew(false)}
              className="text-xs font-semibold text-light-on-surface-variant hover:text-light-on-surface"
            >
              Close
            </button>
          </div>
          {err && (
            <div className="p-2.5 rounded-lg bg-light-error-container text-light-on-error-container text-xs font-medium">
              {err}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-light-on-surface-variant">Customer</span>
              <select
                value={custId}
                onChange={(e) => {
                  setCustId(e.target.value);
                  setVehId('');
                  setPickedSvcIds([]);
                }}
                className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant bg-white text-sm"
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({c.mobile})</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-light-on-surface-variant">Vehicle</span>
              <select
                value={effectiveVehId}
                onChange={(e) => {
                  setVehId(e.target.value);
                  setPickedSvcIds([]);
                }}
                className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant bg-white text-sm"
              >
                {selectedCustomerVehicles.length === 0 ? (
                  <option value="">No vehicle registered</option>
                ) : (
                  selectedCustomerVehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.make} {v.model} ({v.registrationNumber})
                    </option>
                  ))
                )}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-light-on-surface-variant">Date</span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant text-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-light-on-surface-variant">Time slot</span>
              <select
                value={slot}
                onChange={(e) => setSlot(e.target.value)}
                className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant bg-white text-sm"
              >
                {ADMIN_SLOTS.map((sTime) => {
                  const used = garageBookings.filter(
                    (b) => b.date === date && b.slotTime === sTime && b.status !== 'Cancelled' && b.status !== 'No-show'
                  ).length;
                  const open = Math.max(0, activeGarage.baysCapacity - used);
                  return (
                    <option key={sTime} value={sTime}>
                      {sTime} ({open} open)
                    </option>
                  );
                })}
              </select>
            </label>
          </div>

          <div>
            <span className="text-[11px] font-semibold text-light-on-surface-variant block mb-1.5">
              Select services ({selectedVeh ? `${selectedVeh.type} catalogue` : 'all'})
            </span>
            <div className="flex flex-wrap gap-2">
              {compatibleServices.map((s) => {
                const selected = pickedSvcIds.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => togglePickedService(s.id)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                      selected
                        ? 'bg-light-primary text-light-on-primary border-light-primary'
                        : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface'
                    }`}
                  >
                    {s.name} ({formatInr(s.basePrice)})
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 items-center">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Customer reported issues or drop-off notes"
              className="flex-1 min-w-[200px] min-h-[40px] px-3 rounded-lg border border-light-outline-variant text-sm"
            />
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-lg border border-light-primary text-light-primary text-sm font-semibold"
            >
              Save booking
            </button>
            <button
              type="button"
              onClick={(e) => handleCreate(e, true)}
              className="min-h-[40px] px-4 rounded-lg bg-light-primary text-white text-sm font-semibold"
            >
              Save & Check in now
            </button>
          </div>
        </form>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', `All (${garageBookings.length})`],
              ['Confirmed', `Confirmed (${garageBookings.filter((b) => b.status === 'Confirmed').length})`],
              ['Checked-in', `Checked-in (${garageBookings.filter((b) => b.status === 'Checked-in').length})`],
              ['Completed', `Completed (${garageBookings.filter((b) => b.status === 'Completed').length})`],
              ['closed', `Cancelled / No-show (${garageBookings.filter((b) => b.status === 'Cancelled' || b.status === 'No-show').length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                statusFilter === key
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:border-light-primary'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="relative flex items-center w-full sm:w-64">
          <Search className="w-4 h-4 absolute left-3 text-light-outline pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search BKG code, customer, plate"
            className="w-full min-h-[38px] pl-9 pr-3 rounded-lg border border-light-outline-variant bg-white text-xs"
          />
        </div>
      </div>

      {rowError && (
        <div className="p-3 rounded-lg bg-light-error-container text-light-on-error-container text-xs font-medium">
          {rowError}
        </div>
      )}

      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
              <th className="px-4 py-3 text-xs font-semibold text-light-on-surface-variant">Booking</th>
              <th className="px-4 py-3 text-xs font-semibold text-light-on-surface-variant">Customer & Vehicle</th>
              <th className="px-4 py-3 text-xs font-semibold text-light-on-surface-variant">Services & Notes</th>
              <th className="px-4 py-3 text-xs font-semibold text-light-on-surface-variant">Date & Slot</th>
              <th className="px-4 py-3 text-xs font-semibold text-light-on-surface-variant">Status</th>
              <th className="px-4 py-3 text-xs font-semibold text-light-on-surface-variant text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant">
            {filteredBookings.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-sm text-light-on-surface-variant">
                  No bookings match the current filter.
                </td>
              </tr>
            ) : (
              filteredBookings.map((b) => {
                const c = customers.find((x) => x.id === b.customerId);
                const v = vehicles.find((x) => x.id === b.vehicleId);
                const svcNames = b.serviceIds
                  .map((sid) => services.find((s) => s.id === sid)?.name)
                  .filter(Boolean)
                  .join(', ');
                const isResched = reschedId === b.id;
                const isCancel = cancelId === b.id;

                return (
                  <React.Fragment key={b.id}>
                    <tr>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="font-mono text-sm font-semibold text-light-primary">{b.bookingCode}</p>
                        <p className="text-[11px] text-light-on-surface-variant">{b.source}</p>
                      </td>
                      <td className="px-4 py-3 text-sm whitespace-nowrap">
                        <p className="font-medium text-light-on-surface">{c?.name}</p>
                        <p className="font-mono text-xs text-light-on-surface-variant">
                          {v?.make} {v?.model} · {v?.registrationNumber}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs max-w-xs">
                        <p className="font-medium text-light-on-surface truncate">
                          {svcNames || 'General Service'}
                        </p>
                        {b.notes && (
                          <p className="text-light-on-surface-variant truncate">{b.notes}</p>
                        )}
                        {b.cancelReason && (
                          <p className="text-light-error truncate">Reason: {b.cancelReason}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums whitespace-nowrap">
                        {b.date} · {b.slotTime}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge status={b.status} />
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {b.status === 'Confirmed' && (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={activeGarage.subscriptionStatus === 'Suspended'}
                              onClick={() => onCheckIn(b.id)}
                              className="px-3 py-1.5 rounded bg-light-primary text-white text-xs font-semibold disabled:opacity-50"
                            >
                              Check in
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRowError('');
                                setCancelId(null);
                                setReschedId(isResched ? null : b.id);
                                setReschedDate(b.date);
                                setReschedSlot(ADMIN_SLOTS.includes(b.slotTime) ? b.slotTime : ADMIN_SLOTS[0]);
                              }}
                              className="px-2.5 py-1.5 rounded border border-light-outline-variant text-xs font-semibold hover:bg-light-surface-container-low"
                            >
                              Reschedule
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRowError('');
                                const r = markBookingNoShow(b.id);
                                if (!r.ok) setRowError(r.message);
                              }}
                              className="px-2.5 py-1.5 rounded border border-light-outline-variant text-xs font-semibold text-warning hover:bg-warning-container/40"
                            >
                              No-show
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRowError('');
                                setReschedId(null);
                                setCancelId(isCancel ? null : b.id);
                                setCancelReason('');
                              }}
                              className="px-2.5 py-1.5 rounded border border-light-error/40 text-light-error text-xs font-semibold hover:bg-light-error-container/40"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                    {isResched && (
                      <tr className="bg-light-surface-container-low">
                        <td colSpan={6} className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-light-on-surface mr-1">
                              Reschedule {b.bookingCode}:
                            </span>
                            <input
                              type="date"
                              value={reschedDate}
                              onChange={(e) => setReschedDate(e.target.value)}
                              className="min-h-[34px] px-2.5 rounded border border-light-outline-variant bg-white text-xs"
                            />
                            <select
                              value={reschedSlot}
                              onChange={(e) => setReschedSlot(e.target.value)}
                              className="min-h-[34px] px-2.5 rounded border border-light-outline-variant bg-white text-xs"
                            >
                              {ADMIN_SLOTS.map((sTime) => (
                                <option key={sTime}>{sTime}</option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={reschedNote}
                              onChange={(e) => setReschedNote(e.target.value)}
                              placeholder="Reason / customer request (optional)"
                              className="flex-1 min-w-[180px] min-h-[34px] px-2.5 rounded border border-light-outline-variant bg-white text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const r = rescheduleBooking(
                                  b.id,
                                  reschedDate,
                                  reschedSlot,
                                  reschedNote || 'Rescheduled by Admin'
                                );
                                if (!r.ok) setRowError(r.message);
                                else {
                                  setReschedId(null);
                                  setReschedNote('');
                                }
                              }}
                              className="min-h-[34px] px-3 rounded bg-light-primary text-white text-xs font-semibold"
                            >
                              Save new slot
                            </button>
                            <button
                              type="button"
                              onClick={() => setReschedId(null)}
                              className="min-h-[34px] px-3 rounded border border-light-outline-variant bg-white text-xs"
                            >
                              Close
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                    {isCancel && (
                      <tr className="bg-light-error-container/20">
                        <td colSpan={6} className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-light-error mr-1">
                              Cancel {b.bookingCode}:
                            </span>
                            <input
                              type="text"
                              value={cancelReason}
                              onChange={(e) => setCancelReason(e.target.value)}
                              placeholder="Mandatory cancellation reason"
                              className="flex-1 min-w-[220px] min-h-[34px] px-2.5 rounded border border-light-outline-variant bg-white text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const r = cancelBooking(b.id, cancelReason);
                                if (!r.ok) setRowError(r.message);
                                else {
                                  setCancelId(null);
                                  setCancelReason('');
                                }
                              }}
                              className="min-h-[34px] px-3 rounded bg-light-error text-white text-xs font-semibold"
                            >
                              Confirm cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => setCancelId(null)}
                              className="min-h-[34px] px-3 rounded border border-light-outline-variant bg-white text-xs"
                            >
                              Keep booking
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminCustomersView() {
  const { activeGarage, customers, vehicles, jobs, createCustomerAdmin, addVehicle, updateCustomerNotes } = useVsms();
  const [query, setQuery] = useState('');
  const [selectedCustId, setSelectedCustId] = useState(customers[0]?.id || '');
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [noteDraft, setNoteDraft] = useState('');

  // Quick add vehicle for customer
  const [vPlate, setVPlate] = useState('');
  const [vMake, setVMake] = useState('');
  const [vModel, setVModel] = useState('');
  const [vType, setVType] = useState<VehicleType>('car');

  const filtered = customers.filter((c) => {
    if (query.trim().length < 2) return true;
    const q = query.toLowerCase();
    const custVehs = vehicles.filter((v) => v.customerId === c.id);
    return (
      c.name.toLowerCase().includes(q) ||
      c.mobile.toLowerCase().includes(q) ||
      custVehs.some((v) => v.registrationNumber.toLowerCase().includes(q))
    );
  });

  const activeCust = customers.find((c) => c.id === selectedCustId) || filtered[0];
  const custVehicles = activeCust ? vehicles.filter((v) => v.customerId === activeCust.id) : [];
  const custGarageHistory = activeCust
    ? jobs.filter((j) => j.garageId === activeGarage.id && j.customerId === activeCust.id)
    : [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-2xl font-bold">Customers & vehicles</h1>
          <p className="text-sm text-light-on-surface-variant">
            Search by name, mobile or plate · Internal notes are staff-only (FR-CUST-07)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 absolute left-3 text-light-outline" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, mobile, plate"
              className="min-h-[42px] pl-9 pr-3 rounded-lg border border-light-outline-variant bg-white text-sm"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowAdd(!showAdd)}
            className="min-h-[42px] px-4 rounded-lg bg-light-primary text-white text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add customer
          </button>
        </div>
      </div>

      {showAdd && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const r = createCustomerAdmin({ name, mobile, email, address: 'Pune' });
            if (r.id) setSelectedCustId(r.id);
            setShowAdd(false);
            setName('');
            setMobile('');
            setEmail('');
          }}
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3"
        >
          <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Customer full name" className="min-h-[40px] px-3 rounded border border-light-outline-variant text-sm" />
          <input type="text" required value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="+91 98..." className="min-h-[40px] px-3 rounded border border-light-outline-variant font-mono text-sm" />
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email (optional)" className="min-h-[40px] px-3 rounded border border-light-outline-variant text-sm" />
          <button type="submit" className="min-h-[40px] rounded-lg bg-light-primary text-white text-sm font-semibold">Save walk-in customer</button>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 flex flex-col gap-2">
          {filtered.length === 0 ? (
            <div className="p-6 bg-white rounded-xl border border-light-outline-variant text-sm text-center">
              No customer found.
            </div>
          ) : (
            filtered.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setSelectedCustId(c.id);
                  setNoteDraft(c.internalNotesByGarage[activeGarage.id] || '');
                }}
                className={`text-left p-4 rounded-xl border transition-colors ${
                  activeCust?.id === c.id
                    ? 'bg-white border-2 border-light-primary'
                    : 'bg-white border-light-outline-variant hover:border-light-primary'
                }`}
              >
                <p className="font-semibold text-sm text-light-on-surface">{c.name}</p>
                <p className="font-mono text-xs text-light-on-surface-variant">{c.mobile} · {c.address}</p>
              </button>
            ))
          )}
        </div>

        {activeCust && (
          <section className="lg:col-span-7 bg-white border border-light-outline-variant rounded-xl p-6 flex flex-col gap-5">
            <div className="border-b border-light-outline-variant pb-3">
              <h2 className="font-headline text-lg font-bold">{activeCust.name}</h2>
              <p className="font-mono text-xs text-light-on-surface-variant">{activeCust.mobile} · {activeCust.email || 'No email'}</p>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-light-on-surface-variant mb-2">Vehicles ({custVehicles.length})</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {custVehicles.map((v) => (
                  <div key={v.id} className="p-3 rounded-lg bg-light-surface-container-low text-xs">
                    <p className="font-semibold text-light-on-surface">{v.make} {v.model} ({v.year})</p>
                    <p className="font-mono text-light-on-surface-variant">{v.registrationNumber} · {v.odometer.toLocaleString('en-IN')} km</p>
                  </div>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addVehicle({ customerId: activeCust.id, type: vType, registrationNumber: vPlate, make: vMake, model: vModel, year: 2023, fuelType: 'Petrol', odometer: 5000 });
                  setVPlate(''); setVMake(''); setVModel('');
                }}
                className="mt-3 flex flex-wrap gap-2"
              >
                <select value={vType} onChange={(e) => setVType(e.target.value as VehicleType)} className="px-2 py-1.5 rounded border border-light-outline-variant text-xs bg-white">
                  <option value="car">Car</option>
                  <option value="bike">Bike</option>
                </select>
                <input type="text" placeholder="Plate" value={vPlate} onChange={(e) => setVPlate(e.target.value)} className="w-28 px-2.5 py-1.5 rounded border border-light-outline-variant font-mono text-xs uppercase" />
                <input type="text" placeholder="Make" value={vMake} onChange={(e) => setVMake(e.target.value)} className="w-24 px-2.5 py-1.5 rounded border border-light-outline-variant text-xs" />
                <input type="text" placeholder="Model" value={vModel} onChange={(e) => setVModel(e.target.value)} className="w-24 px-2.5 py-1.5 rounded border border-light-outline-variant text-xs" />
                <button type="submit" className="px-3 py-1.5 rounded bg-light-secondary text-white text-xs font-semibold">+ Add vehicle</button>
              </form>
            </div>

            <div className="border-t border-light-outline-variant pt-4">
              <h3 className="text-xs font-semibold text-light-on-surface-variant mb-1.5">Internal staff notes (hidden from customer)</h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={noteDraft || activeCust.internalNotesByGarage[activeGarage.id] || ''}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Staff remarks..."
                  className="flex-1 min-h-[40px] px-3 rounded-lg border border-light-outline-variant text-sm"
                />
                <button
                  type="button"
                  onClick={() => updateCustomerNotes(activeCust.id, noteDraft)}
                  className="px-4 rounded-lg bg-light-primary text-white text-xs font-semibold"
                >
                  Save note
                </button>
              </div>
            </div>

            <div className="border-t border-light-outline-variant pt-4">
              <h3 className="text-xs font-semibold text-light-on-surface-variant mb-2">
                Jobs at {activeGarage.name} ({custGarageHistory.length})
              </h3>
              {custGarageHistory.map((j) => (
                <div key={j.id} className="py-2 flex items-center justify-between text-xs border-b border-light-outline-variant last:border-none">
                  <span className="font-mono font-semibold text-light-primary">{j.jobNumber} · {j.createdAt}</span>
                  <StatusBadge status={j.status} />
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

export function AdminServicesView() {
  const { activeGarage, services, saveServiceType, toggleServiceActive } = useVsms();
  const garageServices = services.filter((s) => s.garageId === activeGarage.id);

  const [name, setName] = useState('');
  const [vType, setVType] = useState<'car' | 'bike' | 'both'>('both');
  const [price, setPrice] = useState('950');
  const [duration, setDuration] = useState('60');
  const [intervalDays, setIntervalDays] = useState('120');

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-headline text-2xl font-bold">Services & pricing catalogue</h1>
        <p className="text-sm text-light-on-surface-variant">
          Price edits apply to new bookings only; existing jobs and invoices keep their snapshot price (FR-SVC-02)
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveServiceType({
            name,
            vehicleType: vType,
            description: 'Workshop service package',
            basePrice: Number(price),
            durationMins: Number(duration),
            intervalDays: Number(intervalDays),
            intervalKm: 5000,
            taxRate: activeGarage.serviceTaxRate,
            active: true,
          });
          setName('');
        }}
        className="bg-white border border-light-outline-variant rounded-xl p-5 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
      >
        <label className="sm:col-span-2 flex flex-col gap-1">
          <span className="text-xs font-semibold">Service name</span>
          <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Brake Overhaul" className="min-h-[40px] px-3 rounded border border-light-outline-variant text-sm" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold">Type</span>
          <select value={vType} onChange={(e) => setVType(e.target.value as typeof vType)} className="min-h-[40px] px-2.5 rounded border border-light-outline-variant bg-white text-sm">
            <option value="both">Both</option>
            <option value="car">Car</option>
            <option value="bike">Bike</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold">Price (INR)</span>
          <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} className="min-h-[40px] px-3 rounded border border-light-outline-variant font-mono text-sm" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold">Mins / Interval</span>
          <div className="flex gap-1">
            <input type="number" value={duration} onChange={(e) => setDuration(e.target.value)} className="w-1/2 min-h-[40px] px-2 rounded border border-light-outline-variant font-mono text-xs" />
            <input type="number" value={intervalDays} onChange={(e) => setIntervalDays(e.target.value)} className="w-1/2 min-h-[40px] px-2 rounded border border-light-outline-variant font-mono text-xs" />
          </div>
        </label>
        <button type="submit" className="min-h-[40px] rounded-lg bg-light-primary text-white text-sm font-semibold">Add service</button>
      </form>

      <div className="bg-white border border-light-outline-variant rounded-xl overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
              <th className="px-4 py-3 text-xs font-semibold">Service</th>
              <th className="px-4 py-3 text-xs font-semibold">Vehicle</th>
              <th className="px-4 py-3 text-xs font-semibold text-right">Base Price</th>
              <th className="px-4 py-3 text-xs font-semibold text-right">Duration</th>
              <th className="px-4 py-3 text-xs font-semibold text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant">
            {garageServices.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3">
                  <p className="text-sm font-semibold">{s.name}</p>
                  <p className="text-xs text-light-on-surface-variant">{s.description}</p>
                </td>
                <td className="px-4 py-3 text-xs capitalize">{s.vehicleType}</td>
                <td className="px-4 py-3 font-mono text-sm text-right tabular-nums">{formatInrFixed(s.basePrice)}</td>
                <td className="px-4 py-3 font-mono text-xs text-right tabular-nums">{s.durationMins}m · {s.intervalDays}d</td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleServiceActive(s.id)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      s.active ? 'bg-success-container text-on-success-container' : 'bg-light-surface-container-high text-light-on-surface-variant'
                    }`}
                  >
                    {s.active ? 'Active' : 'Inactive'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminPartsView() {
  const { activeGarage, parts, stockMovements, createPart, adjustPartStock } = useVsms();
  const garageParts = parts.filter((p) => p.garageId === activeGarage.id);
  const garageMovements = stockMovements.filter((m) => m.garageId === activeGarage.id);

  const [showAdd, setShowAdd] = useState(false);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Lubricants');
  const [purchasePrice, setPurchasePrice] = useState('400');
  const [sellingPrice, setSellingPrice] = useState('600');
  const [stock, setStock] = useState('10');
  const [reorder, setReorder] = useState('3');

  const [ledgerPartId, setLedgerPartId] = useState<string | null>(null);
  const [adjustPartId, setAdjustPartId] = useState<string | null>(null);
  const [adjType, setAdjType] = useState<'receipt' | 'correction'>('receipt');
  const [adjDelta, setAdjDelta] = useState('5');
  const [adjReason, setAdjReason] = useState('');

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-2xl font-bold">Parts & stock inventory</h1>
          <p className="text-sm text-light-on-surface-variant">
            Manage garage SKUs, record stock receipts/corrections, and audit movement ledger
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(!showAdd)}
          className="min-h-[44px] px-4 rounded-lg bg-light-primary text-white text-sm font-semibold inline-flex items-center gap-2"
        >
          <PackagePlus className="w-4 h-4" /> Add spare part
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createPart({
              sku,
              name,
              category,
              compatibleType: 'both',
              unit: 'Piece',
              purchasePrice: Number(purchasePrice),
              sellingPrice: Number(sellingPrice),
              stock: Number(stock),
              reorderLevel: Number(reorder),
            });
            setShowAdd(false);
            setSku('');
            setName('');
          }}
          className="bg-white border border-light-outline-variant rounded-xl p-5 grid grid-cols-2 sm:grid-cols-4 gap-3"
        >
          <input type="text" required placeholder="SKU (unique)" value={sku} onChange={(e) => setSku(e.target.value)} className="min-h-[40px] px-3 rounded border border-light-outline-variant font-mono text-xs uppercase" />
          <input type="text" required placeholder="Part name" value={name} onChange={(e) => setName(e.target.value)} className="min-h-[40px] px-3 rounded border border-light-outline-variant text-sm" />
          <input type="text" placeholder="Category" value={category} onChange={(e) => setCategory(e.target.value)} className="min-h-[40px] px-3 rounded border border-light-outline-variant text-sm" />
          <input type="number" placeholder="Opening stock" value={stock} onChange={(e) => setStock(e.target.value)} className="min-h-[40px] px-3 rounded border border-light-outline-variant font-mono text-sm" />
          <input type="number" placeholder="Purchase ₹" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} className="min-h-[40px] px-3 rounded border border-light-outline-variant font-mono text-sm" />
          <input type="number" placeholder="Selling ₹" value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} className="min-h-[40px] px-3 rounded border border-light-outline-variant font-mono text-sm" />
          <input type="number" placeholder="Reorder level" value={reorder} onChange={(e) => setReorder(e.target.value)} className="min-h-[40px] px-3 rounded border border-light-outline-variant font-mono text-sm" />
          <button type="submit" className="min-h-[40px] rounded-lg bg-light-primary text-white text-sm font-semibold">Save part</button>
        </form>
      )}

      {adjustPartId && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            adjustPartStock(adjustPartId, adjType, Number(adjDelta), adjReason);
            setAdjustPartId(null);
            setAdjReason('');
          }}
          className="bg-light-surface-container-low border border-light-primary/30 rounded-xl p-4 flex flex-wrap gap-3 items-end"
        >
          <div>
            <span className="text-xs font-semibold block mb-1">Movement type</span>
            <select value={adjType} onChange={(e) => setAdjType(e.target.value as typeof adjType)} className="min-h-[40px] px-3 rounded border border-light-outline-variant bg-white text-xs font-semibold">
              <option value="receipt">Stock Receipt (+)</option>
              <option value="correction">Stock Correction (+/-)</option>
            </select>
          </div>
          <div>
            <span className="text-xs font-semibold block mb-1">Quantity delta</span>
            <input type="number" value={adjDelta} onChange={(e) => setAdjDelta(e.target.value)} className="w-24 min-h-[40px] px-3 rounded border border-light-outline-variant bg-white font-mono text-xs" />
          </div>
          <div className="flex-1 min-w-[200px]">
            <span className="text-xs font-semibold block mb-1">Mandatory reason</span>
            <input type="text" required value={adjReason} onChange={(e) => setAdjReason(e.target.value)} placeholder="Invoice ref or audit count note" className="w-full min-h-[40px] px-3 rounded border border-light-outline-variant bg-white text-xs" />
          </div>
          <button type="submit" className="min-h-[40px] px-4 rounded-lg bg-light-primary text-white text-xs font-semibold">Apply</button>
          <button type="button" onClick={() => setAdjustPartId(null)} className="min-h-[40px] px-3 rounded-lg border border-light-outline-variant bg-white text-xs">Cancel</button>
        </form>
      )}

      <div className="bg-white border border-light-outline-variant rounded-xl overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
              <th className="px-4 py-3 text-xs font-semibold">Part / SKU</th>
              <th className="px-4 py-3 text-xs font-semibold text-right">Purchase</th>
              <th className="px-4 py-3 text-xs font-semibold text-right">Selling</th>
              <th className="px-4 py-3 text-xs font-semibold text-right">Stock</th>
              <th className="px-4 py-3 text-xs font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant">
            {garageParts.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3">
                  <p className="text-sm font-semibold">{p.name}</p>
                  <p className="font-mono text-xs text-light-on-surface-variant">{p.sku} · Reorder ≤ {p.reorderLevel}</p>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-right tabular-nums">{formatInr(p.purchasePrice)}</td>
                <td className="px-4 py-3 font-mono text-sm font-semibold text-right tabular-nums">{formatInr(p.sellingPrice)}</td>
                <td className="px-4 py-3 text-right">
                  <span className={`px-2.5 py-0.5 rounded-full font-mono text-xs font-semibold ${
                    p.stock <= p.reorderLevel ? 'bg-light-error-container text-light-on-error-container' : 'bg-success-container text-on-success-container'
                  }`}>
                    {p.stock} {p.unit}
                  </span>
                </td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button type="button" onClick={() => setAdjustPartId(p.id)} className="text-xs font-semibold text-light-primary hover:underline">
                    Adjust stock
                  </button>
                  <button type="button" onClick={() => setLedgerPartId(ledgerPartId === p.id ? null : p.id)} className="inline-flex items-center gap-1 text-xs font-semibold text-light-secondary hover:underline">
                    <History className="w-3.5 h-3.5" /> Ledger
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {ledgerPartId && (
        <div className="bg-white border border-light-outline-variant rounded-xl p-5">
          <h3 className="font-headline text-base font-semibold mb-3">
            Stock-movement ledger — {parts.find((p) => p.id === ledgerPartId)?.name}
          </h3>
          <div className="divide-y divide-light-outline-variant text-xs">
            {garageMovements
              .filter((m) => m.partId === ledgerPartId)
              .map((m) => (
                <div key={m.id} className="py-2 flex items-center justify-between gap-3">
                  <div>
                    <span className="font-mono font-semibold uppercase">{m.type}</span> · {m.reason} ({m.actorName})
                  </div>
                  <div className="font-mono tabular-nums">
                    {m.qtyDelta > 0 ? `+${m.qtyDelta}` : m.qtyDelta} → Bal: {m.balanceAfter} · {m.timestamp}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
