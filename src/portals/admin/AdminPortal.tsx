import { useState } from 'react';
import {
  LayoutDashboard,
  CalendarDays,
  Kanban,
  Users,
  Wrench,
  Package,
  Receipt,
  BarChart3,
  UserCog,
  Settings,
  Bell,
  LogOut,
  AlertTriangle,
} from 'lucide-react';
import { useVsms } from '../../context/VsmsContext';
import { Invoice } from '../../types/vsms';
import { AdminDashboardView } from './AdminDashboardView';
import { AdminJobBoardView } from './AdminJobBoardView';
import {
  AdminBookingsView,
  AdminCustomersView,
  AdminPartsView,
  AdminServicesView,
} from './AdminOperationsViews';
import {
  AdminInvoicesView,
  AdminReportsView,
  AdminSettingsAndAuditView,
  AdminStaffView,
} from './AdminFinanceAndGovernanceViews';
import { InvoiceDocumentModal } from '../../components/InvoiceDocumentModal';
import { NotificationsDrawer } from '../../components/NotificationsDrawer';

type AdminTab =
  | 'dashboard'
  | 'bookings'
  | 'jobs'
  | 'customers'
  | 'services'
  | 'parts'
  | 'invoices'
  | 'reports'
  | 'staff'
  | 'settings';

export function AdminPortal() {
  const { currentUser, activeGarage, notifications, logout } = useVsms();

  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [openCheckInOnJobBoard, setOpenCheckInOnJobBoard] = useState(false);
  const [checkInBookingId, setCheckInBookingId] = useState<string | null>(null);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [activeInvoice, setActiveInvoice] = useState<Invoice | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);

  const unreadCount = notifications.filter(
    (n) => (n.recipientUserId === currentUser.id || n.garageId === activeGarage.id) && !n.read
  ).length;

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'bookings', label: 'Bookings', icon: CalendarDays },
    { id: 'jobs', label: 'Job Board', icon: Kanban },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'services', label: 'Services & Pricing', icon: Wrench },
    { id: 'parts', label: 'Parts & Stock', icon: Package },
    { id: 'invoices', label: 'Invoices & Dues', icon: Receipt },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'staff', label: 'Staff & Roles', icon: UserCog },
    { id: 'settings', label: 'Settings & Audit', icon: Settings },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface">
      {/* Mobile Header */}
      <header className="lg:hidden bg-light-surface-container-lowest border-b border-light-outline-variant px-4 py-3 flex items-center justify-between no-print">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-light-primary text-light-on-primary flex items-center justify-center font-headline font-bold">
            V
          </div>
          <span className="font-headline text-sm font-bold">{activeGarage.name}</span>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={tab}
            onChange={(e) => setTab(e.target.value as AdminTab)}
            className="min-h-[36px] px-2 rounded border border-light-outline-variant bg-white text-xs font-semibold"
          >
            {navItems.map((n) => (
              <option key={n.id} value={n.id}>{n.label}</option>
            ))}
          </select>
          <button type="button" onClick={logout} aria-label="Sign out" className="p-2 border border-light-outline-variant rounded-lg">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Persistent Admin Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 min-h-screen bg-light-surface-container-lowest border-r border-light-outline-variant flex-col justify-between p-4 no-print">
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-2.5 px-2 py-1">
            <div className="w-9 h-9 rounded-lg bg-light-primary text-light-on-primary flex items-center justify-center font-headline font-bold">
              V
            </div>
            <div className="min-w-0">
              <p className="font-headline text-sm font-bold text-light-on-surface truncate">{activeGarage.name}</p>
              <p className="text-[11px] font-semibold text-light-secondary">
                {activeGarage.subscriptionStatus} · {activeGarage.city}
              </p>
            </div>
          </div>

          <nav aria-label="Admin navigation" className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-light-surface-container-low text-light-primary'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-light-outline-variant flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-light-surface-container-high text-light-on-surface flex items-center justify-center text-xs font-semibold shrink-0">
              {currentUser.initials}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-light-on-surface truncate">{currentUser.name}</p>
              <p className="text-[11px] text-light-on-surface-variant">Garage Admin</p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              aria-label="Notifications"
              className="relative w-8 h-8 rounded-lg hover:bg-light-surface-container-low flex items-center justify-center"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-light-primary" />
              )}
            </button>
            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              className="w-8 h-8 rounded-lg hover:bg-light-surface-container-low flex items-center justify-center text-light-on-surface-variant"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 flex flex-col gap-6 no-print">
        {(activeGarage.subscriptionStatus === 'Suspended' || activeGarage.subscriptionStatus === 'Past Due') && (
          <div className="p-4 rounded-xl bg-light-error-container text-light-on-error-container flex items-center gap-3 text-sm font-medium">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>
              Subscription status is <strong>{activeGarage.subscriptionStatus}</strong>.{' '}
              {activeGarage.subscriptionStatus === 'Suspended'
                ? 'Read-only & export access active; new bookings and job check-ins are blocked.'
                : 'Grace period active; please settle your garage subscription.'}
            </span>
          </div>
        )}

        {tab === 'dashboard' && (
          <AdminDashboardView
            onOpenBookings={() => setTab('bookings')}
            onOpenJobBoard={() => setTab('jobs')}
            onOpenWalkIn={() => {
              setCheckInBookingId(null);
              setOpenCheckInOnJobBoard(true);
              setTab('jobs');
            }}
            onOpenInvoices={() => setTab('invoices')}
            onOpenReports={() => setTab('reports')}
            onSelectJob={(jobId) => {
              setSelectedJobId(jobId);
              setTab('jobs');
            }}
          />
        )}

        {tab === 'bookings' && (
          <AdminBookingsView
            onCheckIn={(bookingId) => {
              setCheckInBookingId(bookingId);
              setOpenCheckInOnJobBoard(true);
              setTab('jobs');
            }}
          />
        )}

        {tab === 'jobs' && (
          <AdminJobBoardView
            initialCheckInOpen={openCheckInOnJobBoard}
            initialCheckInBookingId={checkInBookingId}
            initialSelectedJobId={selectedJobId}
            onClearInitials={() => {
              setOpenCheckInOnJobBoard(false);
              setCheckInBookingId(null);
              setSelectedJobId(null);
            }}
            onOpenInvoice={(inv) => setActiveInvoice(inv)}
          />
        )}

        {tab === 'customers' && <AdminCustomersView />}
        {tab === 'services' && <AdminServicesView />}
        {tab === 'parts' && <AdminPartsView />}
        {tab === 'invoices' && <AdminInvoicesView onOpenInvoice={(inv) => setActiveInvoice(inv)} />}
        {tab === 'reports' && <AdminReportsView />}
        {tab === 'staff' && <AdminStaffView />}
        {tab === 'settings' && <AdminSettingsAndAuditView />}
      </main>

      {activeInvoice && (
        <InvoiceDocumentModal invoice={activeInvoice} onClose={() => setActiveInvoice(null)} />
      )}
      <NotificationsDrawer open={notifOpen} onClose={() => setNotifOpen(false)} />
    </div>
  );
}
