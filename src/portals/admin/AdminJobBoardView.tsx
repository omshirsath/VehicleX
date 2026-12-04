import React, { useEffect, useState } from 'react';
import { Plus, Search, X, PhoneCall, FileText, Trash2, AlertTriangle } from 'lucide-react';
import { useVsms } from '../../context/VsmsContext';
import { Invoice, JOB_TRANSITIONS, JobCard, JobStatus, VehicleType } from '../../types/vsms';
import { formatInr, formatInrFixed, StatusBadge } from '../../components/StatusBadge';

interface AdminJobBoardViewProps {
  initialCheckInOpen?: boolean;
  initialCheckInBookingId?: string | null;
  initialSelectedJobId?: string | null;
  onClearInitials: () => void;
  onOpenInvoice: (inv: Invoice) => void;
}

export function AdminJobBoardView({
  initialCheckInOpen = false,
  initialCheckInBookingId = null,
  initialSelectedJobId = null,
  onClearInitials,
  onOpenInvoice,
}: AdminJobBoardViewProps) {
  const {
    activeGarage,
    jobs,
    customers,
    vehicles,
    users,
    services,
    parts,
    invoices,
    bookings,
    checkInJob,
    assignMechanic,
    transitionJobStatus,
    decideEstimate,
    addJobLine,
    removeJobLine,
    generateInvoice,
    holdOrCancelJob,
    createCustomerAdmin,
    addVehicle,
  } = useVsms();

  const [filterType, setFilterType] = useState<'all' | 'car' | 'bike' | 'awaiting' | 'history'>('all');
  const [search, setSearch] = useState('');
  const [showCheckIn, setShowCheckIn] = useState(initialCheckInOpen);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(initialSelectedJobId);

  // Check-in form state
  const garageConfirmedBookings = bookings.filter(
    (b) => b.garageId === activeGarage.id && b.status === 'Confirmed'
  );
  const [ciBookingId, setCiBookingId] = useState('');
  const [ciCustomerId, setCiCustomerId] = useState(customers[0]?.id || '');
  const [ciVehicleId, setCiVehicleId] = useState('');
  const [ciOdometer, setCiOdometer] = useState(19000);
  const [ciOdoOverride, setCiOdoOverride] = useState('');
  const [ciFuel, setCiFuel] = useState<JobCard['fuelLevel']>('1/2');
  const [ciIssues, setCiIssues] = useState('');
  const [ciDamage, setCiDamage] = useState('');
  const [ciEta, setCiEta] = useState('Today, 06:00 PM IST');
  const [ciMechId, setCiMechId] = useState('');
  const [ciError, setCiError] = useState('');

  useEffect(() => {
    if (initialSelectedJobId) {
      setSelectedJobId(initialSelectedJobId);
    }
  }, [initialSelectedJobId]);

  useEffect(() => {
    if (!initialCheckInOpen && !initialCheckInBookingId) return;
    setCiError('');
    setCiOdoOverride('');
    setShowCheckIn(true);

    if (initialCheckInBookingId) {
      const b = bookings.find((x) => x.id === initialCheckInBookingId);
      if (b) {
        setCiBookingId(b.id);
        setCiCustomerId(b.customerId);
        setCiVehicleId(b.vehicleId);
        const v = vehicles.find((x) => x.id === b.vehicleId);
        if (v) setCiOdometer(v.odometer);
        const svcNames = b.serviceIds
          .map((sid) => services.find((s) => s.id === sid)?.name)
          .filter(Boolean)
          .join(', ');
        setCiIssues(b.notes || svcNames || 'Scheduled booking check-in');
        return;
      }
    }

    // Walk-in reset
    const defaultCustId = customers[0]?.id || '';
    const defaultVeh = vehicles.find((v) => v.customerId === defaultCustId && !v.archived);
    setCiBookingId('');
    setCiCustomerId(defaultCustId);
    setCiVehicleId(defaultVeh?.id || '');
    setCiOdometer(defaultVeh?.odometer ?? 10000);
    setCiIssues('');
  }, [initialCheckInOpen, initialCheckInBookingId]);

  // Inline quick customer/vehicle registration inside check-in
  const [inlineNewCust, setInlineNewCust] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustMobile, setNewCustMobile] = useState('');
  const [inlineNewVeh, setInlineNewVeh] = useState(false);
  const [newVehType, setNewVehType] = useState<VehicleType>('car');
  const [newVehPlate, setNewVehPlate] = useState('');
  const [newVehMake, setNewVehMake] = useState('');
  const [newVehModel, setNewVehModel] = useState('');

  // Job card modal state
  const [assignMechSelect, setAssignMechSelect] = useState('');
  const [lineType, setLineType] = useState<'service' | 'part' | 'labour'>('service');
  const [lineRefId, setLineRefId] = useState('');
  const [lineDesc, setLineDesc] = useState('');
  const [linePrice, setLinePrice] = useState('500');
  const [lineQty, setLineQty] = useState(1);
  const [stockOverrideReason, setStockOverrideReason] = useState('');
  const [discountVal, setDiscountVal] = useState('0');
  const [discountReason, setDiscountReason] = useState('');
  const [jobModalError, setJobModalError] = useState('');
  const [holdCancelReason, setHoldCancelReason] = useState('');

  const garageJobs = jobs.filter((j) => j.garageId === activeGarage.id);
  const activeMechanics = users.filter(
    (u) => u.garageId === activeGarage.id && u.role === 'mechanic' && u.status === 'Active'
  );
  const garageParts = parts.filter((p) => p.garageId === activeGarage.id && p.active);
  const garageServices = services.filter((s) => s.garageId === activeGarage.id && s.active);

  const filteredJobs = garageJobs.filter((j) => {
    const veh = vehicles.find((v) => v.id === j.vehicleId);
    const cust = customers.find((c) => c.id === j.customerId);
    if (filterType === 'history') {
      if (j.status !== 'Delivered' && j.status !== 'Cancelled') return false;
    } else {
      if (j.status === 'Delivered' || j.status === 'Cancelled') return false;
      if (filterType === 'car' && veh?.type !== 'car') return false;
      if (filterType === 'bike' && veh?.type !== 'bike') return false;
      if (filterType === 'awaiting' && j.status !== 'Awaiting Approval' && j.status !== 'Awaiting Parts')
        return false;
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        j.jobNumber.toLowerCase().includes(q) ||
        (veh?.registrationNumber.toLowerCase().includes(q) ?? false) ||
        (cust?.name.toLowerCase().includes(q) ?? false)
      );
    }
    return true;
  });

  const activeOnlyJobs = garageJobs.filter((j) => j.status !== 'Delivered' && j.status !== 'Cancelled');

  const columns: { title: string; statuses: JobStatus[] }[] = [
    { title: 'Checked-in & Inspection', statuses: ['Checked-in', 'Inspection'] },
    { title: 'Awaiting Approval', statuses: ['Awaiting Approval'] },
    { title: 'In Progress & Parts', statuses: ['In Progress', 'Awaiting Parts', 'Quality Check'] },
    { title: 'Ready for Delivery', statuses: ['Ready for Delivery'] },
  ];

  const handleCheckInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCiError('');
    const custVehicles = vehicles.filter((v) => v.customerId === ciCustomerId && !v.archived);
    const targetVehId = ciVehicleId || custVehicles[0]?.id;
    if (!targetVehId) {
      setCiError('Select or register a vehicle for this customer.');
      return;
    }
    const res = checkInJob({
      garageId: activeGarage.id,
      bookingId: ciBookingId || undefined,
      customerId: ciCustomerId,
      vehicleId: targetVehId,
      odometer: Number(ciOdometer),
      odometerOverrideReason: ciOdoOverride,
      fuelLevel: ciFuel,
      customerIssues: ciIssues,
      damageNotes: ciDamage,
      expectedDelivery: ciEta,
      mechanicId: ciMechId || undefined,
    });
    if (!res.ok) {
      setCiError(res.message);
      return;
    }
    setShowCheckIn(false);
    onClearInitials();
  };

  const selectedJob = selectedJobId ? garageJobs.find((j) => j.id === selectedJobId) || null : null;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-light-on-surface">Job board</h1>
          <p className="text-sm text-light-on-surface-variant">
            {activeOnlyJobs.length} active job cards across {activeGarage.name} bays
          </p>
        </div>
        <button
          type="button"
          disabled={activeGarage.subscriptionStatus === 'Suspended'}
          onClick={() => {
            const defaultCustId = customers[0]?.id || '';
            const defaultVeh = vehicles.find((v) => v.customerId === defaultCustId && !v.archived);
            setCiError('');
            setCiBookingId('');
            setCiCustomerId(defaultCustId);
            setCiVehicleId(defaultVeh?.id || '');
            setCiOdometer(defaultVeh?.odometer ?? 10000);
            setCiOdoOverride('');
            setCiIssues('');
            setCiDamage('');
            setShowCheckIn(true);
          }}
          className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2 rounded-lg bg-light-primary text-light-on-primary text-sm font-semibold hover:bg-light-primary-container disabled:opacity-50 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Walk-in check-in</span>
        </button>
      </header>

      {/* Filter Bar */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['all', `Active (${activeOnlyJobs.length})`],
              ['car', 'Cars'],
              ['bike', 'Bikes'],
              ['awaiting', 'Awaiting Action'],
              ['history', 'Delivered / Cancelled'],
            ] as Array<[typeof filterType, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilterType(key)}
              className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                filterType === key
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:border-light-primary'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-72 relative flex items-center">
          <Search className="w-4 h-4 absolute left-3 text-light-outline pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search JOB ID, plate, customer"
            className="w-full min-h-[40px] pl-9 pr-3 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-sm focus:border-light-primary focus:outline-none"
          />
        </div>
      </section>

      {filterType === 'history' ? (
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                <th className="px-4 py-3 text-xs font-semibold text-light-on-surface-variant">Job</th>
                <th className="px-4 py-3 text-xs font-semibold text-light-on-surface-variant">Vehicle / Customer</th>
                <th className="px-4 py-3 text-xs font-semibold text-light-on-surface-variant">Status</th>
                <th className="px-4 py-3 text-xs font-semibold text-light-on-surface-variant">Completed</th>
                <th className="px-4 py-3 text-xs font-semibold text-light-on-surface-variant text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {filteredJobs.map((j) => {
                const veh = vehicles.find((v) => v.id === j.vehicleId);
                const cust = customers.find((c) => c.id === j.customerId);
                const inv = invoices.find((i) => i.jobId === j.id && i.status === 'Issued');
                return (
                  <tr key={j.id}>
                    <td className="px-4 py-3 font-mono text-sm font-semibold text-light-primary">{j.jobNumber}</td>
                    <td className="px-4 py-3 text-sm">
                      {veh?.make} {veh?.model} ({veh?.registrationNumber}) · {cust?.name}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={j.status} />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-light-on-surface-variant">
                      {j.deliveredAt || j.createdAt}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {inv ? (
                        <button
                          type="button"
                          onClick={() => onOpenInvoice(inv)}
                          className="text-xs font-semibold text-light-primary hover:underline"
                        >
                          {inv.invoiceNumber}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSelectedJobId(j.id)}
                          className="text-xs font-semibold text-light-secondary hover:underline"
                        >
                          View card
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        /* 4-Column Kanban Grid */
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {columns.map((col) => {
            const colJobs = filteredJobs.filter((j) => col.statuses.includes(j.status));
            return (
              <div
                key={col.title}
                className="bg-light-surface-container-low border border-light-outline-variant rounded-xl p-3 flex flex-col gap-3"
              >
                <header className="flex items-center justify-between px-1 py-1">
                  <h2 className="text-sm font-semibold text-light-on-surface truncate">{col.title}</h2>
                  <span className="px-2 py-0.5 rounded-full bg-light-surface-container-high font-mono text-xs font-semibold text-light-on-surface tabular-nums">
                    {colJobs.length}
                  </span>
                </header>

                {colJobs.length === 0 ? (
                  <p className="text-xs text-light-on-surface-variant text-center py-6">No jobs</p>
                ) : (
                  colJobs.map((job) => {
                    const veh = vehicles.find((v) => v.id === job.vehicleId);
                    const cust = customers.find((c) => c.id === job.customerId);
                    const mech = users.find((u) => u.id === job.mechanicId);
                    const inv = invoices.find((i) => i.jobId === job.id && i.status === 'Issued');
                    const sentEst = job.estimates.find((e) => e.status === 'Sent');
                    const estAmount = sentEst
                      ? sentEst.items.reduce((a, it) => a + it.qty * it.unitPrice * (1 + it.taxRate / 100), 0)
                      : 0;

                    return (
                      <article
                        key={job.id}
                        onClick={() => {
                          setJobModalError('');
                          setSelectedJobId(job.id);
                          setAssignMechSelect(job.mechanicId || activeMechanics[0]?.id || '');
                        }}
                        className={`cursor-pointer bg-light-surface-container-lowest rounded-lg p-3.5 flex flex-col gap-2 transition-colors ${
                          job.status === 'Awaiting Approval'
                            ? 'border-2 border-warning'
                            : job.status === 'Awaiting Parts'
                            ? 'border border-light-error'
                            : 'border border-light-outline-variant hover:border-light-primary'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-light-primary">{job.jobNumber}</span>
                          {sentEst ? (
                            <span className="font-mono text-[11px] font-semibold text-warning tabular-nums">
                              Est. {formatInr(estAmount)}
                            </span>
                          ) : (
                            <span className="font-mono text-[11px] text-light-on-surface-variant tabular-nums">
                              {job.expectedDelivery.replace('Today, ', '')}
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-semibold text-light-on-surface">
                          {veh?.make} {veh?.model}
                        </h3>
                        <p className="font-mono text-[11px] text-light-on-surface-variant">
                          {veh?.registrationNumber} · {cust?.name}
                        </p>

                        <div className="pt-2 mt-1 border-t border-light-outline-variant flex items-center justify-between gap-2">
                          <span className="text-xs text-light-on-surface-variant">
                            {mech ? mech.name.split(' ')[0] : 'Unassigned'}
                          </span>
                          {inv ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenInvoice(inv);
                              }}
                              className="text-xs font-semibold text-light-primary hover:underline"
                            >
                              View invoice
                            </button>
                          ) : sentEst ? (
                            <span className="text-xs font-semibold text-warning">Phone / Portal OK</span>
                          ) : (
                            <StatusBadge status={job.status} />
                          )}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* Walk-in / Booking Check-In Modal */}
      {showCheckIn && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-light-surface-container-lowest w-full max-w-2xl rounded-xl border border-light-outline-variant p-6 flex flex-col gap-5 my-4">
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-3">
              <div>
                <h2 className="font-headline text-xl font-bold text-light-on-surface">Vehicle check-in & job card</h2>
                <p className="text-xs text-light-on-surface-variant">
                  Check in a confirmed booking or walk-in vehicle at {activeGarage.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowCheckIn(false);
                  onClearInitials();
                }}
                className="w-9 h-9 rounded-lg border border-light-outline-variant flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {ciError && (
              <div className="p-3 rounded-lg bg-light-error-container text-light-on-error-container text-xs font-medium">
                {ciError}
              </div>
            )}

            <form onSubmit={handleCheckInSubmit} className="flex flex-col gap-4">
              {garageConfirmedBookings.length > 0 && (
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold">Check in from confirmed booking (optional)</span>
                  <select
                    value={ciBookingId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setCiBookingId(id);
                      const b = garageConfirmedBookings.find((x) => x.id === id);
                      if (b) {
                        setCiCustomerId(b.customerId);
                        setCiVehicleId(b.vehicleId);
                        const v = vehicles.find((x) => x.id === b.vehicleId);
                        if (v) setCiOdometer(v.odometer);
                        const svcNames = b.serviceIds
                          .map((sid) => services.find((s) => s.id === sid)?.name)
                          .filter(Boolean)
                          .join(', ');
                        setCiIssues(b.notes || svcNames);
                      }
                    }}
                    className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant bg-white text-sm"
                  >
                    <option value="">Walk-in (no prior booking)</option>
                    {garageConfirmedBookings.map((b) => {
                      const c = customers.find((x) => x.id === b.customerId);
                      const v = vehicles.find((x) => x.id === b.vehicleId);
                      return (
                        <option key={b.id} value={b.id}>
                          {b.bookingCode} · {c?.name} · {v?.registrationNumber} ({b.date} {b.slotTime})
                        </option>
                      );
                    })}
                  </select>
                  {ciBookingId && (() => {
                    const selectedBkg = garageConfirmedBookings.find((x) => x.id === ciBookingId);
                    if (!selectedBkg) return null;
                    const svcNames = selectedBkg.serviceIds
                      .map((sid) => services.find((s) => s.id === sid)?.name)
                      .filter(Boolean)
                      .join(', ');
                    return (
                      <p className="text-[11px] font-medium text-light-secondary mt-1">
                        Pre-loading {selectedBkg.serviceIds.length} booked service(s): {svcNames}
                      </p>
                    );
                  })()}
                </label>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">Customer</span>
                    <button
                      type="button"
                      onClick={() => setInlineNewCust(!inlineNewCust)}
                      className="text-[11px] font-semibold text-light-primary hover:underline"
                    >
                      {inlineNewCust ? 'Choose existing' : '+ Quick add customer'}
                    </button>
                  </div>
                  {inlineNewCust ? (
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        placeholder="Name"
                        value={newCustName}
                        onChange={(e) => setNewCustName(e.target.value)}
                        className="flex-1 min-h-[40px] px-2.5 rounded border border-light-outline-variant text-xs"
                      />
                      <input
                        type="text"
                        placeholder="+91..."
                        value={newCustMobile}
                        onChange={(e) => setNewCustMobile(e.target.value)}
                        className="w-28 min-h-[40px] px-2.5 rounded border border-light-outline-variant font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const r = createCustomerAdmin({
                            name: newCustName,
                            mobile: newCustMobile,
                            email: '',
                            address: 'Pune',
                          });
                          if (r.id) {
                            setCiCustomerId(r.id);
                            setInlineNewCust(false);
                          } else {
                            setCiError(r.message);
                          }
                        }}
                        className="px-2.5 rounded bg-light-secondary text-white text-xs font-semibold"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <select
                      value={ciCustomerId}
                      onChange={(e) => {
                        setCiCustomerId(e.target.value);
                        setCiVehicleId('');
                      }}
                      className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant bg-white text-sm"
                    >
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.mobile})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">Vehicle</span>
                    <button
                      type="button"
                      onClick={() => setInlineNewVeh(!inlineNewVeh)}
                      className="text-[11px] font-semibold text-light-primary hover:underline"
                    >
                      {inlineNewVeh ? 'Choose existing' : '+ Register vehicle'}
                    </button>
                  </div>
                  {inlineNewVeh ? (
                    <div className="flex flex-wrap gap-1.5">
                      <select
                        value={newVehType}
                        onChange={(e) => setNewVehType(e.target.value as VehicleType)}
                        className="min-h-[38px] px-2 rounded border border-light-outline-variant text-xs bg-white"
                      >
                        <option value="car">Car</option>
                        <option value="bike">Bike</option>
                      </select>
                      <input
                        type="text"
                        placeholder="MH 12 XX 0000"
                        value={newVehPlate}
                        onChange={(e) => setNewVehPlate(e.target.value)}
                        className="w-28 min-h-[38px] px-2 rounded border border-light-outline-variant font-mono text-xs uppercase"
                      />
                      <input
                        type="text"
                        placeholder="Make"
                        value={newVehMake}
                        onChange={(e) => setNewVehMake(e.target.value)}
                        className="w-20 min-h-[38px] px-2 rounded border border-light-outline-variant text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Model"
                        value={newVehModel}
                        onChange={(e) => setNewVehModel(e.target.value)}
                        className="w-20 min-h-[38px] px-2 rounded border border-light-outline-variant text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const r = addVehicle({
                            customerId: ciCustomerId,
                            type: newVehType,
                            registrationNumber: newVehPlate,
                            make: newVehMake,
                            model: newVehModel,
                            year: 2023,
                            fuelType: 'Petrol',
                            odometer: Number(ciOdometer),
                          });
                          if (!r.ok) setCiError(r.message);
                          else if (r.id) {
                            setCiVehicleId(r.id);
                            setInlineNewVeh(false);
                          }
                        }}
                        className="px-2.5 min-h-[38px] rounded bg-light-secondary text-white text-xs font-semibold"
                      >
                        Add
                      </button>
                    </div>
                  ) : (
                    <select
                      value={
                        ciVehicleId ||
                        vehicles.find((v) => v.customerId === ciCustomerId && !v.archived)?.id ||
                        ''
                      }
                      onChange={(e) => {
                        setCiVehicleId(e.target.value);
                        const v = vehicles.find((x) => x.id === e.target.value);
                        if (v) setCiOdometer(v.odometer);
                      }}
                      className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant bg-white text-sm"
                    >
                      {vehicles
                        .filter((v) => v.customerId === ciCustomerId && !v.archived)
                        .map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.make} {v.model} ({v.registrationNumber})
                          </option>
                        ))}
                    </select>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold">Odometer (km)</span>
                  <input
                    type="number"
                    value={ciOdometer}
                    onChange={(e) => setCiOdometer(Number(e.target.value))}
                    className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant font-mono text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold">Fuel level</span>
                  <select
                    value={ciFuel}
                    onChange={(e) => setCiFuel(e.target.value as JobCard['fuelLevel'])}
                    className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant bg-white text-sm"
                  >
                    <option>Empty</option>
                    <option>1/4</option>
                    <option>1/2</option>
                    <option>3/4</option>
                    <option>Full</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold">Assign mechanic</span>
                  <select
                    value={ciMechId}
                    onChange={(e) => setCiMechId(e.target.value)}
                    className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant bg-white text-sm"
                  >
                    <option value="">Leave unassigned</option>
                    {activeMechanics.map((m) => {
                      const openCount = activeOnlyJobs.filter((j) => j.mechanicId === m.id).length;
                      return (
                        <option key={m.id} value={m.id}>
                          {m.name} ({openCount} open)
                        </option>
                      );
                    })}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold">Customer reported issues</span>
                  <input
                    type="text"
                    value={ciIssues}
                    onChange={(e) => setCiIssues(e.target.value)}
                    placeholder="e.g., Periodic service & front brake squeak"
                    className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold">Expected delivery</span>
                  <input
                    type="text"
                    value={ciEta}
                    onChange={(e) => setCiEta(e.target.value)}
                    className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant text-sm"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold">Existing damage notes</span>
                  <input
                    type="text"
                    value={ciDamage}
                    onChange={(e) => setCiDamage(e.target.value)}
                    placeholder="Scratches, dents, missing caps..."
                    className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold">Odometer override reason (if lower)</span>
                  <input
                    type="text"
                    value={ciOdoOverride}
                    onChange={(e) => setCiOdoOverride(e.target.value)}
                    placeholder="Required only if reading < last recorded"
                    className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant text-sm"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCheckIn(false)}
                  className="min-h-[44px] px-4 rounded-lg border border-light-outline-variant text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 rounded-lg bg-light-primary text-light-on-primary text-sm font-semibold"
                >
                  Create job card
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Job Card Detail Modal */}
      {selectedJob && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-light-surface w-full max-w-4xl rounded-xl border border-light-outline-variant overflow-hidden my-6">
            {(() => {
              const veh = vehicles.find((v) => v.id === selectedJob.vehicleId);
              const cust = customers.find((c) => c.id === selectedJob.customerId);
              const inv = invoices.find((i) => i.jobId === selectedJob.id && i.status === 'Issued');
              const sentEst = selectedJob.estimates.find((e) => e.status === 'Sent');
              const allowedNext = JOB_TRANSITIONS[selectedJob.status];
              const subTotal = selectedJob.lines.reduce((s, l) => s + l.qty * l.unitPrice, 0);
              const taxSum = selectedJob.lines.reduce((s, l) => s + l.qty * l.unitPrice * (l.taxRate / 100), 0);

              return (
                <>
                  <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h2 className="font-mono text-xl font-bold text-light-primary">{selectedJob.jobNumber}</h2>
                        <StatusBadge status={selectedJob.status} size="md" />
                      </div>
                      <p className="text-xs text-light-on-surface-variant mt-0.5">
                        {veh?.make} {veh?.model} ({veh?.registrationNumber}) · {cust?.name} ({cust?.mobile}) ·{' '}
                        {selectedJob.odometer.toLocaleString('en-IN')} km
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedJobId(null);
                        onClearInitials();
                      }}
                      className="w-10 h-10 rounded-lg border border-light-outline-variant flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </header>

                  <div className="p-6 flex flex-col gap-6">
                    {jobModalError && (
                      <div className="p-3 rounded-lg bg-light-error-container text-light-on-error-container text-xs font-medium">
                        {jobModalError}
                      </div>
                    )}

                    {/* Assignment & Workflow Transitions */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 flex flex-col gap-2">
                        <span className="text-xs font-semibold text-light-on-surface-variant">Mechanic assignment</span>
                        <div className="flex gap-2">
                          <select
                            value={assignMechSelect}
                            onChange={(e) => setAssignMechSelect(e.target.value)}
                            className="flex-1 min-h-[40px] px-3 rounded-lg border border-light-outline-variant bg-white text-sm"
                          >
                            <option value="">Select mechanic</option>
                            {activeMechanics.map((m) => {
                              const cnt = activeOnlyJobs.filter((x) => x.mechanicId === m.id).length;
                              return (
                                <option key={m.id} value={m.id}>
                                  {m.name} ({cnt} open)
                                </option>
                              );
                            })}
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              const r = assignMechanic(selectedJob.id, assignMechSelect);
                              if (!r.ok) setJobModalError(r.message);
                            }}
                            className="min-h-[40px] px-4 rounded-lg bg-light-secondary text-white text-xs font-semibold"
                          >
                            Assign
                          </button>
                        </div>
                      </div>

                      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 flex flex-col gap-2">
                        <span className="text-xs font-semibold text-light-on-surface-variant">Transition status</span>
                        <div className="flex flex-wrap gap-2">
                          {allowedNext
                            .filter((s) => s !== 'Cancelled')
                            .map((next) => (
                              <button
                                key={next}
                                type="button"
                                onClick={() => {
                                  const r = transitionJobStatus(selectedJob.id, next);
                                  if (!r.ok) setJobModalError(r.message);
                                }}
                                className="min-h-[38px] px-3 rounded-lg bg-light-surface-container-low border border-light-outline-variant text-xs font-semibold hover:border-light-primary"
                              >
                                → {next}
                              </button>
                            ))}
                        </div>
                      </div>
                    </div>

                    {/* Pending Customer Estimate (Admin can record phone/in-person approval FR-JOB-06) */}
                    {sentEst && (
                      <div className="bg-warning-container/40 border border-warning rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4 text-warning" />
                            <span className="text-sm font-bold text-light-on-surface">
                              Pending estimate: {sentEst.title} (
                              {formatInrFixed(
                                sentEst.items.reduce(
                                  (a, it) => a + it.qty * it.unitPrice * (1 + it.taxRate / 100),
                                  0
                                )
                              )}
                              )
                            </span>
                          </div>
                          <p className="text-xs text-light-on-surface-variant mt-0.5">{sentEst.notes}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => decideEstimate(selectedJob.id, sentEst.id, 'Rejected', 'Phone', cust?.name)}
                            className="min-h-[38px] px-3 rounded-lg border border-light-outline-variant bg-white text-xs font-semibold"
                          >
                            Record Phone Reject
                          </button>
                          <button
                            type="button"
                            onClick={() => decideEstimate(selectedJob.id, sentEst.id, 'Approved', 'Phone', cust?.name)}
                            className="min-h-[38px] px-3.5 rounded-lg bg-light-primary text-white text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <PhoneCall className="w-3.5 h-3.5" /> Record Phone Approval
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Line Items & Billing */}
                    <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col gap-4">
                      <div className="flex items-center justify-between">
                        <h3 className="font-headline text-base font-semibold">Approved job lines</h3>
                        <span className="font-mono text-sm font-bold tabular-nums">
                          Total incl. GST: {formatInrFixed(subTotal + taxSum)}
                        </span>
                      </div>

                      <div className="divide-y divide-light-outline-variant">
                        {selectedJob.lines.map((l) => (
                          <div key={l.id} className="py-2 flex items-center justify-between gap-2 text-sm">
                            <div>
                              <span className="font-medium text-light-on-surface">{l.description}</span>
                              <span className="ml-2 text-xs text-light-on-surface-variant capitalize">
                                ({l.type} · Qty {l.qty} · {formatInrFixed(l.unitPrice)} + {l.taxRate}% GST)
                              </span>
                            </div>
                            {!inv && (
                              <button
                                type="button"
                                onClick={() => removeJobLine(selectedJob.id, l.id)}
                                className="p-1.5 text-light-error hover:bg-light-error-container rounded"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>

                      {!inv && selectedJob.status !== 'Cancelled' && (
                        <div className="pt-3 border-t border-light-outline-variant flex flex-col gap-2">
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                            <select
                              value={lineType}
                              onChange={(e) => {
                                setLineType(e.target.value as typeof lineType);
                                setLineRefId('');
                              }}
                              className="sm:col-span-2 min-h-[40px] px-2 rounded border border-light-outline-variant bg-white text-xs font-semibold"
                            >
                              <option value="service">Service</option>
                              <option value="part">Part</option>
                              <option value="labour">Labour</option>
                            </select>

                            {lineType === 'service' && (
                              <select
                                value={lineRefId || garageServices[0]?.id || ''}
                                onChange={(e) => setLineRefId(e.target.value)}
                                className="sm:col-span-5 min-h-[40px] px-2 rounded border border-light-outline-variant bg-white text-xs"
                              >
                                {garageServices.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.name} ({formatInr(s.basePrice)})
                                  </option>
                                ))}
                              </select>
                            )}

                            {lineType === 'part' && (
                              <select
                                value={lineRefId || garageParts[0]?.id || ''}
                                onChange={(e) => setLineRefId(e.target.value)}
                                className="sm:col-span-5 min-h-[40px] px-2 rounded border border-light-outline-variant bg-white text-xs"
                              >
                                {garageParts.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.name} (Stock: {p.stock} · {formatInr(p.sellingPrice)})
                                  </option>
                                ))}
                              </select>
                            )}

                            {lineType === 'labour' && (
                              <>
                                <input
                                  type="text"
                                  value={lineDesc}
                                  onChange={(e) => setLineDesc(e.target.value)}
                                  placeholder="Labour item"
                                  className="sm:col-span-3 min-h-[40px] px-2 rounded border border-light-outline-variant text-xs"
                                />
                                <input
                                  type="number"
                                  value={linePrice}
                                  onChange={(e) => setLinePrice(e.target.value)}
                                  className="sm:col-span-2 min-h-[40px] px-2 rounded border border-light-outline-variant font-mono text-xs"
                                />
                              </>
                            )}

                            <input
                              type="number"
                              min={1}
                              value={lineQty}
                              onChange={(e) => setLineQty(Number(e.target.value))}
                              className="sm:col-span-1 min-h-[40px] px-2 rounded border border-light-outline-variant font-mono text-xs"
                            />
                            <input
                              type="text"
                              value={stockOverrideReason}
                              onChange={(e) => setStockOverrideReason(e.target.value)}
                              placeholder="Backorder reason (optional)"
                              className="sm:col-span-2 min-h-[40px] px-2 rounded border border-light-outline-variant text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                setJobModalError('');
                                if (lineType === 'part') {
                                  const p = garageParts.find((x) => x.id === lineRefId) || garageParts[0];
                                  if (!p) return;
                                  const r = addJobLine(
                                    selectedJob.id,
                                    {
                                      type: 'part',
                                      refId: p.id,
                                      description: p.name,
                                      qty: lineQty,
                                      unitPrice: p.sellingPrice,
                                      taxRate: activeGarage.partsTaxRate,
                                    },
                                    stockOverrideReason
                                  );
                                  if (!r.ok) setJobModalError(r.message);
                                } else if (lineType === 'service') {
                                  const s = garageServices.find((x) => x.id === lineRefId) || garageServices[0];
                                  if (!s) return;
                                  const r = addJobLine(selectedJob.id, {
                                    type: 'service',
                                    refId: s.id,
                                    description: s.name,
                                    qty: lineQty,
                                    unitPrice: s.basePrice,
                                    taxRate: s.taxRate,
                                  });
                                  if (!r.ok) setJobModalError(r.message);
                                } else {
                                  const r = addJobLine(selectedJob.id, {
                                    type: 'labour',
                                    description: lineDesc || 'Workshop labour',
                                    qty: lineQty,
                                    unitPrice: Number(linePrice) || 0,
                                    taxRate: activeGarage.serviceTaxRate,
                                  });
                                  if (!r.ok) setJobModalError(r.message);
                                }
                              }}
                              className="sm:col-span-2 min-h-[40px] rounded bg-light-secondary text-white text-xs font-semibold"
                            >
                              + Add line
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Generate Invoice / Cancel Job Footer */}
                    <div className="flex flex-wrap items-end justify-between gap-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4">
                      {inv ? (
                        <div className="flex items-center justify-between w-full">
                          <div>
                            <p className="text-sm font-semibold text-light-on-surface">
                              Invoice {inv.invoiceNumber} issued ({inv.paymentStatus})
                            </p>
                            <p className="font-mono text-xs text-light-on-surface-variant">
                              Grand Total: {formatInrFixed(inv.grandTotal)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedJobId(null);
                              onOpenInvoice(inv);
                            }}
                            className="min-h-[44px] px-4 rounded-lg bg-light-primary text-white text-sm font-semibold inline-flex items-center gap-2"
                          >
                            <FileText className="w-4 h-4" /> Open invoice & payments
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex flex-wrap gap-2 items-end">
                            <label className="flex flex-col gap-1">
                              <span className="text-xs font-semibold">Discount (INR)</span>
                              <input
                                type="number"
                                min={0}
                                value={discountVal}
                                onChange={(e) => setDiscountVal(e.target.value)}
                                className="w-28 min-h-[40px] px-2.5 rounded border border-light-outline-variant font-mono text-xs"
                              />
                            </label>
                            <label className="flex flex-col gap-1">
                              <span className="text-xs font-semibold">Discount reason (if &gt; 0)</span>
                              <input
                                type="text"
                                value={discountReason}
                                onChange={(e) => setDiscountReason(e.target.value)}
                                placeholder="Audited reason"
                                className="w-48 min-h-[40px] px-2.5 rounded border border-light-outline-variant text-xs"
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                const r = generateInvoice(
                                  selectedJob.id,
                                  Number(discountVal) || 0,
                                  discountReason
                                );
                                if (!r.ok) setJobModalError(r.message);
                              }}
                              className="min-h-[40px] px-4 rounded-lg bg-light-primary text-white text-xs font-semibold"
                            >
                              Issue GST Invoice
                            </button>
                          </div>

                          {selectedJob.status !== 'Delivered' && selectedJob.status !== 'Cancelled' && (
                            <div className="flex gap-2 items-end">
                              <input
                                type="text"
                                value={holdCancelReason}
                                onChange={(e) => setHoldCancelReason(e.target.value)}
                                placeholder="Cancel reason"
                                className="w-40 min-h-[40px] px-2.5 rounded border border-light-outline-variant text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const r = holdOrCancelJob(selectedJob.id, 'cancel', holdCancelReason);
                                  if (!r.ok) setJobModalError(r.message);
                                  else setSelectedJobId(null);
                                }}
                                className="min-h-[40px] px-3 rounded-lg border border-light-error text-light-error text-xs font-semibold"
                              >
                                Cancel job
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
