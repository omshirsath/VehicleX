import React, { useState } from 'react';
import {
  Wrench,
  Package,
  Bell,
  ChevronRight,
  ArrowLeft,
  Plus,
  Send,
  History,
  Trash2,
  LogOut,
  WifiOff,
} from 'lucide-react';
import { useVsms } from '../../context/VsmsContext';
import { JOB_TRANSITIONS, JobStatus } from '../../types/vsms';
import { formatInr, formatInrFixed, StatusBadge } from '../../components/StatusBadge';
import { NotificationsDrawer } from '../../components/NotificationsDrawer';

export function MechanicPortal() {
  const {
    currentUser,
    activeGarage,
    offlineMode,
    jobs,
    vehicles,
    parts,
    services,
    notifications,
    transitionJobStatus,
    updateJobNotes,
    addJobLine,
    removeJobLine,
    createEstimateRequest,
    logout,
  } = useVsms();

  const [view, setView] = useState<'queue' | 'parts'>('queue');
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);

  const [notesDraft, setNotesDraft] = useState('');
  const [partSearch, setPartSearch] = useState('');

  // Add job line state
  const [lineType, setLineType] = useState<'part' | 'service' | 'labour'>('part');
  const [selectedRefId, setSelectedRefId] = useState('');
  const [customDesc, setCustomDesc] = useState('');
  const [customPrice, setCustomPrice] = useState('450');
  const [lineQty, setLineQty] = useState(1);
  const [lineError, setLineError] = useState('');

  // Estimate request builder state
  const [showEstBuilder, setShowEstBuilder] = useState(false);
  const [estTitle, setEstTitle] = useState('');
  const [estNotes, setEstNotes] = useState('');
  const [estDesc, setEstDesc] = useState('');
  const [estPrice, setEstPrice] = useState('850');
  const [estItems, setEstItems] = useState<
    Array<{ type: 'service' | 'labour' | 'part'; refId?: string; description: string; qty: number; unitPrice: number; taxRate: number }>
  >([]);

  const myQueue = jobs.filter(
    (j) =>
      j.garageId === activeGarage.id &&
      j.mechanicId === currentUser.id &&
      j.status !== 'Delivered' &&
      j.status !== 'Cancelled'
  );

  const garageParts = parts.filter((p) => p.garageId === activeGarage.id && p.active);
  const garageServices = services.filter((s) => s.garageId === activeGarage.id && s.active);
  const unreadCount = notifications.filter((n) => n.recipientUserId === currentUser.id && !n.read).length;

  const activeJob = selectedJobId ? myQueue.find((j) => j.id === selectedJobId) || null : null;

  const openJob = (jobId: string) => {
    const j = myQueue.find((x) => x.id === jobId);
    if (j) {
      setNotesDraft(j.mechanicNotes || '');
      setLineError('');
      setShowEstBuilder(false);
      setSelectedJobId(jobId);
    }
  };

  const handleAddLine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeJob) return;
    setLineError('');

    if (lineType === 'part') {
      const p = garageParts.find((x) => x.id === selectedRefId) || garageParts[0];
      if (!p) return;
      const res = addJobLine(activeJob.id, {
        type: 'part',
        refId: p.id,
        description: p.name,
        qty: lineQty,
        unitPrice: p.sellingPrice,
        taxRate: activeGarage.partsTaxRate,
      });
      if (!res.ok) setLineError(res.message);
    } else if (lineType === 'service') {
      const s = garageServices.find((x) => x.id === selectedRefId) || garageServices[0];
      if (!s) return;
      const res = addJobLine(activeJob.id, {
        type: 'service',
        refId: s.id,
        description: s.name,
        qty: lineQty,
        unitPrice: s.basePrice,
        taxRate: s.taxRate,
      });
      if (!res.ok) setLineError(res.message);
    } else {
      const res = addJobLine(activeJob.id, {
        type: 'labour',
        description: customDesc || 'Additional workshop labour',
        qty: lineQty,
        unitPrice: Number(customPrice) || 0,
        taxRate: activeGarage.serviceTaxRate,
      });
      if (!res.ok) setLineError(res.message);
      else setCustomDesc('');
    }
  };

  const handleSendEstimate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeJob) return;
    const res = createEstimateRequest(activeJob.id, estTitle, estNotes, estItems);
    if (!res.ok) {
      setLineError(res.message);
    } else {
      setShowEstBuilder(false);
      setEstTitle('');
      setEstNotes('');
      setEstItems([]);
    }
  };

  return (
    <div className="min-h-screen bg-light-surface flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 bg-light-surface-container-lowest border-b border-light-outline-variant">
        <div className="max-w-5xl mx-auto px-4 py-2.5 flex items-center justify-between gap-6">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-lg bg-light-primary text-light-on-primary flex items-center justify-center font-headline font-bold">
              V
            </div>
            <span className="font-headline text-base font-bold text-light-on-surface whitespace-nowrap">
              {activeGarage.name}
            </span>
          </div>

          <nav className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => {
                setView('queue');
                setSelectedJobId(null);
              }}
              className={`min-h-[40px] px-3 rounded-lg text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                view === 'queue'
                  ? 'bg-light-surface-container-low text-light-primary'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              <Wrench className="w-4 h-4" />
              <span>My Jobs ({myQueue.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setView('parts');
                setSelectedJobId(null);
              }}
              className={`min-h-[40px] px-3 rounded-lg text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                view === 'parts'
                  ? 'bg-light-surface-container-low text-light-primary'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              <Package className="w-4 h-4" />
              <span>Parts Stock</span>
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              aria-label="Notifications"
              className="relative w-11 h-11 rounded-lg border border-light-outline-variant flex items-center justify-center hover:bg-light-surface-container-low"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-light-primary text-white font-mono text-[10px] flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              className="w-11 h-11 rounded-lg border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:text-light-primary"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {offlineMode && (
        <div className="bg-light-error-container text-light-on-error-container px-4 py-2.5 text-center text-xs font-semibold flex items-center justify-center gap-2">
          <WifiOff className="w-4 h-4" />
          <span>Workshop network offline: updates will show &quot;Not saved&quot; until connectivity returns (NFR-RES-01).</span>
        </div>
      )}

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-6">
        {view === 'queue' && !activeJob && (
          <div className="flex flex-col gap-5">
            <div>
              <h1 className="font-headline text-2xl font-bold text-light-on-surface">
                Assigned queue — {currentUser.name}
              </h1>
              <p className="text-sm text-light-on-surface-variant">
                Showing only jobs assigned to you at {activeGarage.name} (FR-JOB-03)
              </p>
            </div>

            {myQueue.length === 0 ? (
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-10 text-center">
                <p className="font-semibold text-base text-light-on-surface">No jobs assigned</p>
                <p className="text-sm text-light-on-surface-variant mt-1">
                  Your Garage Admin will assign checked-in vehicles to your bay here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {myQueue.map((job) => {
                  const veh = vehicles.find((v) => v.id === job.vehicleId);
                  return (
                    <button
                      key={job.id}
                      type="button"
                      onClick={() => openJob(job.id)}
                      className="text-left bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary rounded-xl p-5 flex flex-col gap-3 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-base font-bold text-light-primary">{job.jobNumber}</span>
                        <StatusBadge status={job.status} size="md" />
                      </div>
                      <div>
                        <h2 className="font-headline text-lg font-semibold text-light-on-surface">
                          {veh?.make} {veh?.model}
                        </h2>
                        <p className="font-mono text-xs text-light-on-surface-variant mt-0.5">
                          {veh?.registrationNumber} · {job.odometer.toLocaleString('en-IN')} km · ETA {job.expectedDelivery}
                        </p>
                      </div>
                      <p className="text-sm text-light-on-surface-variant line-clamp-2 bg-light-surface-container-low rounded-lg p-3">
                        {job.customerIssues}
                      </p>
                      <div className="flex items-center justify-between pt-1 text-xs font-semibold text-light-primary">
                        <span>Tap to update status, parts & findings</span>
                        <ChevronRight className="w-4 h-4" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {view === 'queue' && activeJob && (
          <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setSelectedJobId(null)}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-sm font-semibold"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to queue</span>
              </button>
              <StatusBadge status={activeJob.status} size="md" />
            </div>

            {(() => {
              const veh = vehicles.find((v) => v.id === activeJob.vehicleId);
              const allowedNext: JobStatus[] = JOB_TRANSITIONS[activeJob.status].filter(
                (s) => s !== 'Delivered' && s !== 'Cancelled'
              );
              // Garage-scoped history only (FR-HIST-02)
              const garageVehicleHistory = jobs.filter(
                (j) =>
                  j.garageId === activeGarage.id &&
                  j.vehicleId === activeJob.vehicleId &&
                  j.id !== activeJob.id &&
                  j.status === 'Delivered'
              );

              return (
                <>
                  <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-sm font-bold text-light-primary">{activeJob.jobNumber}</span>
                        <h1 className="font-headline text-2xl font-bold text-light-on-surface">
                          {veh?.make} {veh?.model} ({veh?.registrationNumber})
                        </h1>
                      </div>
                      <span className="font-mono text-xs text-light-on-surface-variant tabular-nums">
                        Odometer: {activeJob.odometer.toLocaleString('en-IN')} km · Fuel: {activeJob.fuelLevel}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      <div className="p-3 rounded-lg bg-light-surface-container-low">
                        <span className="text-xs font-semibold text-light-on-surface-variant block">Reported issues</span>
                        <span className="text-light-on-surface">{activeJob.customerIssues}</span>
                      </div>
                      <div className="p-3 rounded-lg bg-light-surface-container-low">
                        <span className="text-xs font-semibold text-light-on-surface-variant block">Existing damage notes</span>
                        <span className="text-light-on-surface">{activeJob.damageNotes}</span>
                      </div>
                    </div>

                    {/* 1-2 Tap Status Controls (44px+ touch targets) */}
                    <div className="pt-3 border-t border-light-outline-variant">
                      <p className="text-xs font-semibold text-light-on-surface-variant mb-2">
                        Quick status update (valid next transitions):
                      </p>
                      <div className="flex flex-wrap gap-2.5">
                        {allowedNext.map((next) => (
                          <button
                            key={next}
                            type="button"
                            onClick={() => {
                              const res = transitionJobStatus(activeJob.id, next);
                              if (!res.ok) setLineError(res.message);
                            }}
                            className="min-h-[48px] px-5 rounded-lg bg-light-primary text-light-on-primary text-sm font-semibold hover:bg-light-primary-container transition-colors"
                          >
                            Move to {next}
                          </button>
                        ))}
                      </div>
                    </div>
                  </section>

                  {lineError && (
                    <div className="p-3.5 rounded-lg bg-light-error-container text-light-on-error-container text-sm font-medium">
                      {lineError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Left 7 cols: Work lines + Request Estimate */}
                    <div className="lg:col-span-7 flex flex-col gap-6">
                      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col gap-4">
                        <div className="flex items-center justify-between">
                          <h2 className="font-headline text-base font-semibold">Services & parts on job</h2>
                          <button
                            type="button"
                            onClick={() => setShowEstBuilder(!showEstBuilder)}
                            className="min-h-[40px] px-3.5 rounded-lg bg-warning-container text-on-warning-container text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Request extra-work approval</span>
                          </button>
                        </div>

                        {showEstBuilder && (
                          <form
                            onSubmit={handleSendEstimate}
                            className="p-4 rounded-xl bg-light-surface-container-low border border-warning/40 flex flex-col gap-3"
                          >
                            <h3 className="font-headline text-sm font-bold text-light-on-surface">
                              New customer estimate (moves job to Awaiting Approval)
                            </h3>
                            <input
                              type="text"
                              value={estTitle}
                              onChange={(e) => setEstTitle(e.target.value)}
                              placeholder="Estimate title (e.g., Rear tyre & brake shoe)"
                              className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant bg-white text-sm"
                            />
                            <textarea
                              rows={2}
                              value={estNotes}
                              onChange={(e) => setEstNotes(e.target.value)}
                              placeholder="Inspection findings for customer..."
                              className="px-3 py-2 rounded-lg border border-light-outline-variant bg-white text-sm"
                            />
                            <div className="flex flex-wrap gap-2">
                              <input
                                type="text"
                                value={estDesc}
                                onChange={(e) => setEstDesc(e.target.value)}
                                placeholder="Item description"
                                className="flex-1 min-w-[160px] min-h-[40px] px-3 rounded-lg border border-light-outline-variant bg-white text-xs"
                              />
                              <input
                                type="number"
                                value={estPrice}
                                onChange={(e) => setEstPrice(e.target.value)}
                                placeholder="Rate (INR)"
                                className="w-28 min-h-[40px] px-3 rounded-lg border border-light-outline-variant bg-white font-mono text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  if (!estDesc.trim()) return;
                                  setEstItems((prev) => [
                                    ...prev,
                                    {
                                      type: 'labour',
                                      description: estDesc.trim(),
                                      qty: 1,
                                      unitPrice: Number(estPrice) || 0,
                                      taxRate: 18,
                                    },
                                  ]);
                                  setEstDesc('');
                                }}
                                className="min-h-[40px] px-3 rounded-lg border border-light-outline bg-white text-xs font-semibold"
                              >
                                + Add item
                              </button>
                            </div>
                            {estItems.length > 0 && (
                              <div className="text-xs space-y-1">
                                {estItems.map((it, i) => (
                                  <div key={i} className="flex justify-between">
                                    <span>{it.description}</span>
                                    <span className="font-mono">{formatInrFixed(it.unitPrice)} + 18% GST</span>
                                  </div>
                                ))}
                              </div>
                            )}
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setShowEstBuilder(false)}
                                className="px-3 py-2 rounded-lg border border-light-outline-variant bg-white text-xs font-semibold"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                className="px-4 py-2 rounded-lg bg-light-primary text-white text-xs font-semibold"
                              >
                                Send estimate to customer
                              </button>
                            </div>
                          </form>
                        )}

                        <div className="divide-y divide-light-outline-variant">
                          {activeJob.lines.map((l) => (
                            <div key={l.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                              <div>
                                <p className="font-medium text-light-on-surface">{l.description}</p>
                                <p className="text-xs text-light-on-surface-variant capitalize">
                                  {l.type} · Qty {l.qty} · {formatInr(l.unitPrice)}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => removeJobLine(activeJob.id, l.id)}
                                aria-label="Remove line"
                                className="w-9 h-9 rounded-lg text-light-error hover:bg-light-error-container flex items-center justify-center"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          ))}
                        </div>

                        <form onSubmit={handleAddLine} className="pt-3 border-t border-light-outline-variant flex flex-col gap-2.5">
                          <span className="text-xs font-semibold text-light-on-surface-variant">Add part / service / labour</span>
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                            <select
                              value={lineType}
                              onChange={(e) => {
                                setLineType(e.target.value as typeof lineType);
                                setSelectedRefId('');
                              }}
                              className="sm:col-span-3 min-h-[44px] px-2.5 rounded-lg border border-light-outline-variant bg-white text-xs font-semibold"
                            >
                              <option value="part">Part</option>
                              <option value="service">Service</option>
                              <option value="labour">Labour</option>
                            </select>

                            {lineType === 'part' && (
                              <select
                                value={selectedRefId || garageParts[0]?.id || ''}
                                onChange={(e) => setSelectedRefId(e.target.value)}
                                className="sm:col-span-5 min-h-[44px] px-2.5 rounded-lg border border-light-outline-variant bg-white text-xs"
                              >
                                {garageParts.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.name} ({p.stock} in stock · {formatInr(p.sellingPrice)})
                                  </option>
                                ))}
                              </select>
                            )}

                            {lineType === 'service' && (
                              <select
                                value={selectedRefId || garageServices[0]?.id || ''}
                                onChange={(e) => setSelectedRefId(e.target.value)}
                                className="sm:col-span-5 min-h-[44px] px-2.5 rounded-lg border border-light-outline-variant bg-white text-xs"
                              >
                                {garageServices.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.name} ({formatInr(s.basePrice)})
                                  </option>
                                ))}
                              </select>
                            )}

                            {lineType === 'labour' && (
                              <>
                                <input
                                  type="text"
                                  value={customDesc}
                                  onChange={(e) => setCustomDesc(e.target.value)}
                                  placeholder="Labour description"
                                  className="sm:col-span-3 min-h-[44px] px-2.5 rounded-lg border border-light-outline-variant text-xs"
                                />
                                <input
                                  type="number"
                                  value={customPrice}
                                  onChange={(e) => setCustomPrice(e.target.value)}
                                  placeholder="Rate"
                                  className="sm:col-span-2 min-h-[44px] px-2.5 rounded-lg border border-light-outline-variant font-mono text-xs"
                                />
                              </>
                            )}

                            <input
                              type="number"
                              min={1}
                              value={lineQty}
                              onChange={(e) => setLineQty(Number(e.target.value))}
                              className="sm:col-span-2 min-h-[44px] px-2.5 rounded-lg border border-light-outline-variant font-mono text-xs"
                            />
                            <button
                              type="submit"
                              className="sm:col-span-2 min-h-[44px] px-3 rounded-lg bg-light-secondary text-light-on-secondary text-xs font-semibold inline-flex items-center justify-center gap-1"
                            >
                              <Plus className="w-3.5 h-3.5" /> Add
                            </button>
                          </div>
                        </form>
                      </section>
                    </div>

                    {/* Right 5 cols: Findings + Garage-scoped History */}
                    <div className="lg:col-span-5 flex flex-col gap-6">
                      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col gap-3">
                        <h2 className="font-headline text-base font-semibold">Inspection findings & notes</h2>
                        <textarea
                          rows={4}
                          maxLength={1000}
                          value={notesDraft}
                          onChange={(e) => setNotesDraft(e.target.value)}
                          placeholder="Record findings, measurements, or technician remarks..."
                          className="w-full p-3 rounded-lg border border-light-outline-variant text-sm focus:border-light-primary focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => updateJobNotes(activeJob.id, notesDraft)}
                          className="min-h-[44px] px-4 rounded-lg bg-light-primary text-light-on-primary text-sm font-semibold"
                        >
                          Save findings
                        </button>
                      </section>

                      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col gap-3">
                        <div className="flex items-center gap-2">
                          <History className="w-4 h-4 text-light-secondary" />
                          <h2 className="font-headline text-base font-semibold">
                            Vehicle history at {activeGarage.name}
                          </h2>
                        </div>
                        {garageVehicleHistory.length === 0 ? (
                          <p className="text-xs text-light-on-surface-variant">
                            No prior completed jobs at this garage.
                          </p>
                        ) : (
                          garageVehicleHistory.map((hj) => (
                            <div key={hj.id} className="p-3 rounded-lg bg-light-surface-container-low text-xs">
                              <div className="flex justify-between font-semibold">
                                <span className="font-mono text-light-primary">{hj.jobNumber}</span>
                                <span className="tabular-nums">{hj.deliveredAt}</span>
                              </div>
                              <p className="text-light-on-surface-variant mt-1">
                                {hj.lines.map((l) => l.description).join(', ')}
                              </p>
                            </div>
                          ))
                        )}
                      </section>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {view === 'parts' && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-headline text-2xl font-bold text-light-on-surface">
                  Parts availability ({activeGarage.name})
                </h1>
                <p className="text-xs text-light-on-surface-variant">
                  Read-only bay stock check · Purchase prices restricted per FR-PART-07
                </p>
              </div>
              <input
                type="search"
                value={partSearch}
                onChange={(e) => setPartSearch(e.target.value)}
                placeholder="Search SKU or part name..."
                className="w-full sm:w-72 min-h-[42px] px-3.5 rounded-lg border border-light-outline-variant bg-white text-sm"
              />
            </div>

            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <th className="px-4 py-3 text-xs font-semibold text-light-on-surface-variant">Part / SKU</th>
                    <th className="px-4 py-3 text-xs font-semibold text-light-on-surface-variant">Category</th>
                    <th className="px-4 py-3 text-xs font-semibold text-light-on-surface-variant text-right">Selling Price</th>
                    <th className="px-4 py-3 text-xs font-semibold text-light-on-surface-variant text-right">Available</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {garageParts
                    .filter(
                      (p) =>
                        p.name.toLowerCase().includes(partSearch.toLowerCase()) ||
                        p.sku.toLowerCase().includes(partSearch.toLowerCase())
                    )
                    .map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3">
                          <p className="text-sm font-semibold text-light-on-surface">{p.name}</p>
                          <p className="font-mono text-xs text-light-on-surface-variant">{p.sku}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-light-on-surface-variant capitalize">
                          {p.category} · {p.compatibleType}
                        </td>
                        <td className="px-4 py-3 font-mono text-sm text-right tabular-nums">
                          {formatInrFixed(p.sellingPrice)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full font-mono text-xs font-semibold tabular-nums ${
                              p.stock === 0
                                ? 'bg-light-error-container text-light-on-error-container'
                                : p.stock <= p.reorderLevel
                                ? 'bg-warning-container text-on-warning-container'
                                : 'bg-success-container text-on-success-container'
                            }`}
                          >
                            {p.stock} {p.unit}
                          </span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      <NotificationsDrawer open={notifOpen} onClose={() => setNotifOpen(false)} />
    </div>
  );
}
