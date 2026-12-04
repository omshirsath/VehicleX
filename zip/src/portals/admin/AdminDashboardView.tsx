import { useState } from 'react';
import { CalendarPlus, Plus, ArrowUpRight, AlertTriangle } from 'lucide-react';
import { useVsms } from '../../context/VsmsContext';
import { formatInrFixed, StatusBadge } from '../../components/StatusBadge';
import {
  computeGarageRevenue,
  CURRENT_BUSINESS_DATE_ISO,
  RevenuePeriod,
} from '../../utils/revenue';

interface AdminDashboardViewProps {
  onOpenBookings: () => void;
  onOpenJobBoard: () => void;
  onOpenWalkIn: () => void;
  onOpenInvoices: () => void;
  onOpenReports: () => void;
  onSelectJob: (jobId: string) => void;
}

const PERIOD_LABELS: Array<{ id: RevenuePeriod; label: string; subtitle: string }> = [
  { id: 'today', label: 'Today', subtitle: '03 Dec 2026' },
  { id: '7d', label: '7D', subtitle: 'Last 7 days' },
  { id: 'month', label: 'Month', subtitle: 'Dec 2026' },
  { id: 'all', label: 'All', subtitle: 'All issued' },
];

export function AdminDashboardView({
  onOpenBookings,
  onOpenJobBoard,
  onOpenWalkIn,
  onOpenInvoices,
  onOpenReports,
  onSelectJob,
}: AdminDashboardViewProps) {
  const { activeGarage, jobs, bookings, invoices, payments, parts, users, customers, vehicles } = useVsms();
  const [revPeriod, setRevPeriod] = useState<RevenuePeriod>('today');

  const garageJobs = jobs.filter((j) => j.garageId === activeGarage.id);
  const activeJobs = garageJobs.filter((j) => j.status !== 'Delivered' && j.status !== 'Cancelled');
  const readyCount = activeJobs.filter((j) => j.status === 'Ready for Delivery').length;
  const attentionJobsCount = activeJobs.filter(
    (j) => j.status === 'Awaiting Approval' || j.status === 'Awaiting Parts'
  ).length;

  const garageBookings = bookings.filter(
    (b) => b.garageId === activeGarage.id && b.status !== 'Cancelled' && b.status !== 'No-show'
  );
  const todaysBookings = garageBookings.filter((b) => b.date === CURRENT_BUSINESS_DATE_ISO);
  const todaysPendingCheckIn = todaysBookings.filter((b) => b.status === 'Confirmed').length;
  const upcomingConfirmed = garageBookings.filter((b) => b.status === 'Confirmed').length;

  const rev = computeGarageRevenue(activeGarage.id, invoices, payments, revPeriod);
  const periodMeta = PERIOD_LABELS.find((p) => p.id === revPeriod)!;

  const mechanics = users.filter((u) => u.garageId === activeGarage.id && u.role === 'mechanic' && u.status === 'Active');
  const lowStockParts = parts.filter((p) => p.garageId === activeGarage.id && p.active && p.stock <= p.reorderLevel);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-light-on-surface">
            Today&apos;s operations
          </h1>
          <p className="text-sm text-light-on-surface-variant tabular-nums">
            Thursday, 03 Dec 2026 · {activeGarage.name} ({activeGarage.city})
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenBookings}
            disabled={activeGarage.subscriptionStatus === 'Suspended'}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-sm font-semibold text-light-on-surface hover:bg-light-surface-container-low disabled:opacity-50 whitespace-nowrap"
          >
            <CalendarPlus className="w-4 h-4 text-light-secondary" />
            <span>Bookings</span>
          </button>
          <button
            type="button"
            onClick={onOpenInvoices}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-sm font-semibold text-light-on-surface hover:bg-light-surface-container-low whitespace-nowrap"
          >
            Record payment
          </button>
          <button
            type="button"
            onClick={onOpenWalkIn}
            disabled={activeGarage.subscriptionStatus === 'Suspended'}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2 rounded-lg bg-light-primary text-light-on-primary text-sm font-semibold hover:bg-light-primary-container disabled:opacity-50 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Walk-in check-in</span>
          </button>
        </div>
      </header>

      {/* Top 4 KPI Cards — each reconciles directly to underlying lists */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        <button
          type="button"
          onClick={onOpenJobBoard}
          className="text-left bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary rounded-xl p-5 flex flex-col justify-between gap-2 transition-colors"
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-xs font-semibold text-light-on-surface-variant">Vehicles in garage</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-light-on-surface-variant" />
          </div>
          <span className="font-headline text-4xl font-bold text-light-on-surface tabular-nums">
            {activeJobs.length}
          </span>
          <span className="text-xs text-light-secondary font-medium">
            {readyCount} ready · {attentionJobsCount} awaiting action
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenBookings}
          className="text-left bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary rounded-xl p-5 flex flex-col justify-between gap-2 transition-colors"
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-xs font-semibold text-light-on-surface-variant">Today&apos;s bookings</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-light-on-surface-variant" />
          </div>
          <span className="font-headline text-4xl font-bold text-light-on-surface tabular-nums">
            {todaysBookings.length}
          </span>
          <span className="text-xs text-light-on-surface-variant tabular-nums">
            {todaysPendingCheckIn} pending check-in · {upcomingConfirmed} total upcoming
          </span>
        </button>

        {/* Collected Revenue Card with FR-DASH-02 Period Switcher (Today / 7D / Month / All) */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs font-semibold text-light-on-surface-variant">Collected revenue</span>
            <div className="flex items-center gap-0.5 bg-light-surface-container-low p-0.5 rounded-md">
              {PERIOD_LABELS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setRevPeriod(p.id)}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors ${
                    revPeriod === p.id
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <span className="font-headline text-3xl xl:text-4xl font-bold text-success tabular-nums">
            {formatInrFixed(rev.collectedTotal)}
          </span>
          <div className="flex items-center justify-between gap-2 text-xs text-light-on-surface-variant tabular-nums">
            <span>
              {periodMeta.subtitle} · Invoiced {formatInrFixed(rev.invoicedTotal)}
            </span>
            <button
              type="button"
              onClick={onOpenReports}
              className="text-light-primary font-semibold hover:underline shrink-0"
            >
              Report
            </button>
          </div>
        </article>

        <button
          type="button"
          onClick={onOpenInvoices}
          className="text-left bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary rounded-xl p-5 flex flex-col justify-between gap-2 transition-colors"
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-xs font-semibold text-light-on-surface-variant">Pending dues</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-light-on-surface-variant" />
          </div>
          <span className="font-headline text-3xl xl:text-4xl font-bold text-light-primary tabular-nums">
            {formatInrFixed(rev.pendingDuesTotal)}
          </span>
          <span className="text-xs text-light-error font-medium">
            {rev.unpaidOrPartialCount} unpaid / partial issued {rev.unpaidOrPartialCount === 1 ? 'invoice' : 'invoices'}
          </span>
        </button>
      </section>

      {attentionJobsCount > 0 && (
        <div className="p-3.5 rounded-xl bg-warning-container/60 border border-warning/40 flex flex-wrap items-center justify-between gap-3 text-xs text-on-warning-container">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              <strong>{attentionJobsCount}</strong> active {attentionJobsCount === 1 ? 'job needs' : 'jobs need'} customer approval or spare parts before work resumes.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenJobBoard}
            className="font-semibold underline hover:no-underline whitespace-nowrap"
          >
            Review on Job Board
          </button>
        </div>
      )}

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 cols */}
        <div className="lg:col-span-7 flex flex-col gap-3 min-w-0">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-lg font-semibold text-light-on-surface">
              Today&apos;s check-ins & approvals
            </h2>
            <button
              type="button"
              onClick={onOpenJobBoard}
              className="text-xs font-semibold text-light-primary hover:underline whitespace-nowrap"
            >
              Open Job Board
            </button>
          </div>

          <div className="w-full overflow-x-auto bg-light-surface-container-lowest border border-light-outline-variant rounded-xl">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                  <th className="px-4 py-2.5 text-xs font-semibold text-light-on-surface-variant">Job / Plate</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-light-on-surface-variant">Customer</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-light-on-surface-variant">Mechanic</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-light-on-surface-variant">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {activeJobs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-sm text-light-on-surface-variant">
                      No active vehicles in workshop. Start a walk-in check-in above.
                    </td>
                  </tr>
                ) : (
                  activeJobs.slice(0, 6).map((job) => {
                    const cust = customers.find((c) => c.id === job.customerId);
                    const veh = vehicles.find((v) => v.id === job.vehicleId);
                    const mech = users.find((u) => u.id === job.mechanicId);
                    return (
                      <tr
                        key={job.id}
                        onClick={() => onSelectJob(job.id)}
                        className="hover:bg-light-surface-container-low cursor-pointer transition-colors"
                      >
                        <td className="px-4 py-3 whitespace-nowrap">
                          <p className="font-mono text-sm font-semibold text-light-primary">{job.jobNumber}</p>
                          <p className="font-mono text-xs text-light-on-surface-variant">{veh?.registrationNumber}</p>
                        </td>
                        <td className="px-4 py-3 text-sm text-light-on-surface whitespace-nowrap">{cust?.name}</td>
                        <td className="px-4 py-3 text-sm text-light-on-surface-variant whitespace-nowrap">
                          {mech?.name.split(' ')[0] || 'Unassigned'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <StatusBadge status={job.status} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right 5 cols */}
        <div className="lg:col-span-5 flex flex-col gap-6 min-w-0">
          <div className="flex flex-col gap-3">
            <h2 className="font-headline text-lg font-semibold text-light-on-surface">Mechanic workload</h2>
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 divide-y divide-light-outline-variant">
              {mechanics.length === 0 ? (
                <p className="text-xs text-light-on-surface-variant py-2">No active mechanics in this garage.</p>
              ) : (
                mechanics.map((m) => {
                  const openCount = activeJobs.filter((j) => j.mechanicId === m.id).length;
                  return (
                    <div key={m.id} className="py-2.5 flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-light-on-surface">{m.name}</span>
                      <span className="font-mono text-xs text-light-secondary tabular-nums">
                        {openCount} open {openCount === 1 ? 'job' : 'jobs'}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <h2 className="font-headline text-lg font-semibold text-light-on-surface">Low-stock alerts</h2>
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 divide-y divide-light-outline-variant">
              {lowStockParts.length === 0 ? (
                <p className="text-xs text-light-on-surface-variant py-2">All spare parts are above reorder level.</p>
              ) : (
                lowStockParts.map((p) => (
                  <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-light-on-surface truncate">{p.name}</p>
                      <p className="font-mono text-xs text-light-on-surface-variant">
                        {p.sku} · Reorder at {p.reorderLevel}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-mono text-xs font-semibold tabular-nums shrink-0 ${
                        p.stock === 0
                          ? 'bg-light-error-container text-light-on-error-container'
                          : 'bg-warning-container text-on-warning-container'
                      }`}
                    >
                      {p.stock} left
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
