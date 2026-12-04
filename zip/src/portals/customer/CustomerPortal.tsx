import { useState } from 'react';
import {
  Bell,
  CalendarPlus,
  Receipt,
  Car,
  Bike,
  AlertTriangle,
  MessageSquare,
  Plus,
  LogOut,
} from 'lucide-react';
import { useVsms } from '../../context/VsmsContext';
import { Invoice } from '../../types/vsms';
import { formatInr, formatInrFixed, StatusBadge } from '../../components/StatusBadge';
import { BookServiceView } from './BookServiceView';
import { LiveTrackingView } from './LiveTrackingView';
import { CustomerVehiclesView } from './CustomerVehiclesView';
import { CustomerSupportDrawer } from './CustomerSupportDrawer';
import { InvoiceDocumentModal } from '../../components/InvoiceDocumentModal';
import { NotificationsDrawer } from '../../components/NotificationsDrawer';

type CustomerTab = 'home' | 'book' | 'tracking' | 'vehicles' | 'invoices';

export function CustomerPortal() {
  const {
    currentUser,
    activeGarage,
    customers,
    vehicles,
    jobs,
    bookings,
    invoices,
    notifications,
    rescheduleBooking,
    cancelBooking,
    updateCustomerPreferences,
    logout,
  } = useVsms();

  const [tab, setTab] = useState<CustomerTab>('home');
  const [trackingJobId, setTrackingJobId] = useState<string | undefined>(undefined);
  const [activeInvoice, setActiveInvoice] = useState<Invoice | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  const [rescheduleTarget, setRescheduleTarget] = useState<string | null>(null);
  const [reschedDate, setReschedDate] = useState('2026-12-09');
  const [reschedSlot, setReschedSlot] = useState('12:30 PM IST');
  const [cancelReason, setCancelReason] = useState('');
  const [actionError, setActionError] = useState('');

  const customerId = currentUser.customerId || 'cust-rohan';
  const customerProfile = customers.find((c) => c.id === customerId);
  const myVehicles = vehicles.filter((v) => v.customerId === customerId && !v.archived);
  const myJobs = jobs.filter((j) => j.customerId === customerId);
  const activeJob = myJobs.find((j) => j.status !== 'Delivered' && j.status !== 'Cancelled');
  const myBookings = bookings.filter((b) => b.customerId === customerId && b.status === 'Confirmed');
  const myInvoices = invoices.filter((i) => i.customerId === customerId);
  const unreadCount = notifications.filter((n) => n.recipientUserId === currentUser.id && !n.read).length;

  const activeEstimate = activeJob?.estimates.find((e) => e.status === 'Sent');
  const activeEstimateTotal = activeEstimate
    ? activeEstimate.items.reduce((acc, it) => acc + it.qty * it.unitPrice * (1 + it.taxRate / 100), 0)
    : 0;

  return (
    <div className="min-h-screen bg-light-surface flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-20 bg-light-surface-container-lowest border-b border-light-outline-variant no-print">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setTab('home')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <div className="w-9 h-9 rounded-lg bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-base font-bold">
              V
            </div>
            <span className="font-headline text-base font-bold text-light-on-surface">{activeGarage.name}</span>
          </button>

          <nav aria-label="Customer navigation" className="hidden md:flex items-center gap-6">
            {(
              [
                ['home', 'Home'],
                ['book', 'Book service'],
                ['tracking', 'Live tracking'],
                ['vehicles', 'My vehicles'],
                ['invoices', 'Invoices'],
              ] as Array<[CustomerTab, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`py-1.5 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                  tab === key
                    ? 'border-light-primary text-light-primary'
                    : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setChatOpen(true)}
              aria-label="Open support assistant"
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-lg border border-light-outline-variant text-xs font-semibold text-light-on-surface hover:bg-light-surface-container-low whitespace-nowrap shrink-0"
            >
              <MessageSquare className="w-4 h-4 text-light-secondary" />
              <span className="hidden sm:inline">Help</span>
            </button>
            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              aria-label="Notifications"
              className="relative inline-flex items-center justify-center w-10 h-10 rounded-lg border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-light-primary text-white font-mono text-[10px] flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-light-outline-variant">
              <div className="w-8 h-8 rounded-full bg-light-surface-container-high text-light-on-surface flex items-center justify-center text-xs font-semibold">
                {currentUser.initials}
              </div>
              <span className="text-xs font-semibold text-light-on-surface whitespace-nowrap">{currentUser.name}</span>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              aria-label="Sign out"
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Nav Row */}
        <div className="md:hidden flex items-center gap-2 overflow-x-auto px-4 pb-2">
          {(
            [
              ['home', 'Home'],
              ['book', 'Book'],
              ['tracking', 'Tracking'],
              ['vehicles', 'Vehicles'],
              ['invoices', 'Invoices'],
            ] as Array<[CustomerTab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                tab === key
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-low text-light-on-surface-variant'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {tab === 'home' && (
          <div className="flex flex-col gap-8">
            {/* Greeting + Primary Action */}
            <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="font-headline text-3xl sm:text-4xl font-bold text-light-on-surface">
                  Good morning, {currentUser.name.split(' ')[0]}
                </h1>
                <p className="text-base text-light-on-surface-variant mt-1">
                  {activeEstimate
                    ? '1 active service requires your approval before work continues.'
                    : activeJob
                    ? `${activeJob.jobNumber} is currently ${activeJob.status}.`
                    : `${myVehicles.length} registered vehicles · ${activeGarage.name}, ${activeGarage.city}`}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setTab('invoices')}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-sm font-semibold text-light-on-surface hover:border-light-primary whitespace-nowrap"
                >
                  <Receipt className="w-4 h-4 text-light-secondary" />
                  <span>Invoices ({myInvoices.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('book')}
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2 rounded-lg bg-light-primary text-light-on-primary text-sm font-semibold hover:bg-light-primary-container whitespace-nowrap"
                >
                  <CalendarPlus className="w-4 h-4" />
                  <span>Book service</span>
                </button>
              </div>
            </section>

            {/* 12-Col Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left 7 cols */}
              <div className="lg:col-span-7 flex flex-col gap-8 min-w-0">
                <section className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-headline text-lg font-semibold text-light-on-surface">Active service</h2>
                    <span className="font-mono text-xs text-light-on-surface-variant tabular-nums">
                      LIVE · IST
                    </span>
                  </div>

                  {activeJob ? (
                    (() => {
                      const veh = vehicles.find((v) => v.id === activeJob.vehicleId);
                      const mech = activeJob.mechanicId ? 'Imran' : 'Assigning';
                      return (
                        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 flex flex-col gap-4">
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-2.5">
                              <span className="font-mono text-sm font-semibold text-light-primary">
                                {activeJob.jobNumber}
                              </span>
                              <StatusBadge status={activeJob.status} />
                            </div>
                            <h3 className="font-headline text-xl font-semibold text-light-on-surface mt-1">
                              {veh?.make} {veh?.model}
                            </h3>
                            <p className="font-mono text-xs text-light-on-surface-variant">
                              {veh?.registrationNumber} · Mechanic: {mech} · Est. ready {activeJob.expectedDelivery}
                            </p>
                          </div>

                          {activeEstimate && (
                            <div className="bg-light-surface-container-low rounded-lg p-4 flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5">
                                <AlertTriangle className="w-5 h-5 text-warning shrink-0" />
                                <p className="text-sm text-light-on-surface">
                                  Extra work estimate: {activeEstimate.title}
                                </p>
                              </div>
                              <span className="font-mono text-base font-bold text-light-on-surface tabular-nums shrink-0">
                                {formatInr(activeEstimateTotal)}
                              </span>
                            </div>
                          )}

                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => {
                                setTrackingJobId(activeJob.id);
                                setTab('tracking');
                              }}
                              className="min-h-[44px] px-5 py-2 rounded-lg bg-light-primary text-light-on-primary text-sm font-semibold hover:bg-light-primary-container"
                            >
                              {activeEstimate ? 'Review estimate & track' : 'Open live tracking'}
                            </button>
                          </div>
                        </article>
                      );
                    })()
                  ) : (
                    <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 text-sm text-light-on-surface-variant">
                      No vehicle currently in the workshop.{' '}
                      <button
                        type="button"
                        onClick={() => setTab('book')}
                        className="text-light-primary font-semibold hover:underline"
                      >
                        Book a service slot
                      </button>
                    </div>
                  )}
                </section>

                {/* Upcoming Bookings */}
                <section className="flex flex-col gap-3">
                  <h2 className="font-headline text-lg font-semibold text-light-on-surface">Upcoming bookings</h2>
                  {myBookings.length === 0 ? (
                    <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 text-sm text-light-on-surface-variant">
                      No upcoming bookings.
                    </div>
                  ) : (
                    myBookings.map((b) => {
                      const veh = vehicles.find((v) => v.id === b.vehicleId);
                      const isManaging = rescheduleTarget === b.id;
                      return (
                        <article
                          key={b.id}
                          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col gap-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-4">
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-semibold text-light-secondary">
                                  {b.bookingCode}
                                </span>
                                <StatusBadge status={b.status} />
                              </div>
                              <p className="text-sm font-semibold text-light-on-surface">
                                {veh?.make} {veh?.model} · {veh?.registrationNumber}
                              </p>
                              <p className="text-xs text-light-on-surface-variant tabular-nums">
                                {b.date} · {b.slotTime} · {activeGarage.name}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setRescheduleTarget(isManaging ? null : b.id);
                                setActionError('');
                              }}
                              className="min-h-[40px] px-4 py-2 rounded-lg border border-light-outline-variant text-xs font-semibold text-light-on-surface hover:bg-light-surface-container-low whitespace-nowrap"
                            >
                              {isManaging ? 'Close' : 'Reschedule / Cancel'}
                            </button>
                          </div>

                          {isManaging && (
                            <div className="pt-3 border-t border-light-outline-variant flex flex-col gap-3">
                              {actionError && (
                                <p className="text-xs text-light-error font-medium">{actionError}</p>
                              )}
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <input
                                  type="date"
                                  value={reschedDate}
                                  onChange={(e) => setReschedDate(e.target.value)}
                                  className="min-h-[38px] px-3 rounded border border-light-outline-variant text-xs"
                                />
                                <select
                                  value={reschedSlot}
                                  onChange={(e) => setReschedSlot(e.target.value)}
                                  className="min-h-[38px] px-3 rounded border border-light-outline-variant text-xs bg-white"
                                >
                                  <option>10:00 AM IST</option>
                                  <option>12:30 PM IST</option>
                                  <option>03:00 PM IST</option>
                                  <option>05:00 PM IST</option>
                                </select>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const res = rescheduleBooking(b.id, reschedDate, reschedSlot);
                                    if (!res.ok) setActionError(res.message);
                                    else setRescheduleTarget(null);
                                  }}
                                  className="min-h-[38px] px-3 rounded bg-light-primary text-white text-xs font-semibold"
                                >
                                  Confirm reschedule
                                </button>
                              </div>
                              <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                  type="text"
                                  value={cancelReason}
                                  onChange={(e) => setCancelReason(e.target.value)}
                                  placeholder="Reason for cancellation"
                                  className="flex-1 min-h-[38px] px-3 rounded border border-light-outline-variant text-xs"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const res = cancelBooking(b.id, cancelReason);
                                    if (!res.ok) setActionError(res.message);
                                    else {
                                      setRescheduleTarget(null);
                                      setCancelReason('');
                                    }
                                  }}
                                  className="min-h-[38px] px-3 rounded border border-light-error text-light-error text-xs font-semibold hover:bg-light-error-container"
                                >
                                  Cancel booking
                                </button>
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })
                  )}
                </section>
              </div>

              {/* Right 5 cols: My Vehicles & Notification Preferences */}
              <aside className="lg:col-span-5 flex flex-col gap-6 min-w-0">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-headline text-lg font-semibold text-light-on-surface">My vehicles</h2>
                    <button
                      type="button"
                      onClick={() => setTab('vehicles')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-light-primary hover:underline"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add / History
                    </button>
                  </div>

                  <div className="flex flex-col gap-3">
                    {myVehicles.map((v) => {
                      const VIcon = v.type === 'bike' ? Bike : Car;
                      const inGarage = myJobs.some(
                        (j) => j.vehicleId === v.id && j.status !== 'Delivered' && j.status !== 'Cancelled'
                      );
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setTab(inGarage ? 'tracking' : 'book')}
                          className="text-left bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 hover:border-light-primary transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <div className="flex items-center gap-2 min-w-0">
                              <VIcon className="w-5 h-5 text-light-primary shrink-0" />
                              <h3 className="font-headline text-base font-semibold text-light-on-surface truncate">
                                {v.make} {v.model}
                              </h3>
                            </div>
                            <span className="font-mono text-xs bg-light-surface-container-low px-2.5 py-0.5 rounded text-light-on-surface-variant shrink-0">
                              {v.registrationNumber}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-xs text-light-on-surface-variant tabular-nums">
                            <span>
                              {inGarage
                                ? `In garage today · ${v.odometer.toLocaleString('en-IN')} km`
                                : `Last service ${v.lastServiceDate || 'N/A'} · ${v.odometer.toLocaleString('en-IN')} km`}
                            </span>
                            {!inGarage && v.nextServiceDueDate && (
                              <span className="font-semibold text-light-primary shrink-0">
                                Due {v.nextServiceDueDate}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Notification Preferences (FR-NOTIF-07) */}
                {customerProfile && (
                  <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col gap-3">
                    <h3 className="font-headline text-sm font-semibold text-light-on-surface">
                      Reminder & notification preferences
                    </h3>
                    <label className="flex items-center justify-between text-xs text-light-on-surface cursor-pointer">
                      <span>Next-service-due reminders (7d & 1d prior)</span>
                      <input
                        type="checkbox"
                        checked={customerProfile.notifyReminders}
                        onChange={(e) =>
                          updateCustomerPreferences(customerId, {
                            notifyReminders: e.target.checked,
                            notifyBookingAlerts: customerProfile.notifyBookingAlerts,
                          })
                        }
                        className="rounded border-light-outline text-light-primary"
                      />
                    </label>
                    <p className="text-[11px] text-light-on-surface-variant">
                      Transactional alerts (booking confirmations, estimate approvals, invoices) stay active.
                    </p>
                  </div>
                )}
              </aside>
            </div>
          </div>
        )}

        {tab === 'book' && (
          <BookServiceView onBack={() => setTab('home')} onSuccess={() => setTab('home')} />
        )}

        {tab === 'tracking' && <LiveTrackingView initialJobId={trackingJobId} />}

        {tab === 'vehicles' && (
          <CustomerVehiclesView onOpenInvoice={(inv) => setActiveInvoice(inv)} />
        )}

        {tab === 'invoices' && (
          <div className="flex flex-col gap-5">
            <div>
              <h1 className="font-headline text-2xl sm:text-3xl font-bold text-light-on-surface">
                Invoices & payments
              </h1>
              <p className="text-sm text-light-on-surface-variant">
                Download A4 GST invoices and review payment status for your serviced vehicles
              </p>
            </div>

            {myInvoices.length === 0 ? (
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-10 text-center text-sm text-light-on-surface-variant">
                No invoices issued yet.
              </div>
            ) : (
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                      <th className="px-4 py-3 text-xs font-semibold text-light-on-surface-variant">Invoice</th>
                      <th className="px-4 py-3 text-xs font-semibold text-light-on-surface-variant">Vehicle / Job</th>
                      <th className="px-4 py-3 text-xs font-semibold text-light-on-surface-variant">Status</th>
                      <th className="px-4 py-3 text-xs font-semibold text-light-on-surface-variant text-right">Amount</th>
                      <th className="px-4 py-3 text-xs font-semibold text-light-on-surface-variant text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {myInvoices.map((inv) => {
                      const veh = vehicles.find((v) => v.id === inv.vehicleId);
                      return (
                        <tr key={inv.id} className="hover:bg-light-surface-container-low/50">
                          <td className="px-4 py-3.5">
                            <p className="font-mono text-sm font-semibold text-light-primary">{inv.invoiceNumber}</p>
                            <p className="text-xs text-light-on-surface-variant tabular-nums">{inv.issuedAt}</p>
                          </td>
                          <td className="px-4 py-3.5 text-sm">
                            <p className="font-medium text-light-on-surface">
                              {veh?.make} {veh?.model}
                            </p>
                            <p className="font-mono text-xs text-light-on-surface-variant">{inv.jobNumber}</p>
                          </td>
                          <td className="px-4 py-3.5">
                            <StatusBadge status={inv.paymentStatus} />
                          </td>
                          <td className="px-4 py-3.5 font-mono text-sm font-semibold text-right tabular-nums">
                            {formatInrFixed(inv.grandTotal)}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => setActiveInvoice(inv)}
                              className="px-3 py-1.5 rounded-lg bg-light-primary text-light-on-primary text-xs font-semibold"
                            >
                              View / PDF
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>

      {activeInvoice && (
        <InvoiceDocumentModal invoice={activeInvoice} onClose={() => setActiveInvoice(null)} readOnly />
      )}
      <NotificationsDrawer open={notifOpen} onClose={() => setNotifOpen(false)} />
      <CustomerSupportDrawer open={chatOpen} onClose={() => setChatOpen(false)} />
    </div>
  );
}
