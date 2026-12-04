import React, { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Building2,
  Users,
  ShieldCheck,
  Plus,
  Search,
  Bell,
  LogOut,
  Lock,
  CheckCircle2,
  AlertTriangle,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useVsms } from '../../context/VsmsContext';
import {
  Garage,
  SubscriptionPlan,
  SubscriptionStatus,
} from '../../types/vsms';
import { StatusBadge } from '../../components/StatusBadge';
import { NotificationsDrawer } from '../../components/NotificationsDrawer';

type SuperTab = 'dashboard' | 'garages' | 'users' | 'audit';

const SUBSCRIPTION_STATUSES: SubscriptionStatus[] = [
  'Trial',
  'Active',
  'Past Due',
  'Suspended',
  'Archived',
];

const PLANS: SubscriptionPlan[] = ['Starter', 'Growth', 'Enterprise'];

export function SuperAdminPortal() {
  const {
    currentUser,
    garages,
    users,
    jobs,
    invoices,
    notifications,
    auditLogs,
    onboardGarage,
    updateGarageSubscription,
    logout,
  } = useVsms();

  const [tab, setTab] = useState<SuperTab>('dashboard');
  const [notifOpen, setNotifOpen] = useState(false);

  // Filters
  const [garageQuery, setGarageQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | SubscriptionStatus>('All');
  const [auditQuery, setAuditQuery] = useState('');
  const [auditScope, setAuditScope] = useState<'all' | 'tenancy' | 'security'>('all');

  // Onboarding modal state
  const [onboardOpen, setOnboardOpen] = useState(false);
  const [formName, setFormName] = useState('');
  const [formCity, setFormCity] = useState('Pune');
  const [formAddress, setFormAddress] = useState('');
  const [formContact, setFormContact] = useState('');
  const [formOwnerName, setFormOwnerName] = useState('');
  const [formOwnerEmail, setFormOwnerEmail] = useState('');
  const [formOwnerMobile, setFormOwnerMobile] = useState('');
  const [formPlan, setFormPlan] = useState<SubscriptionPlan>('Starter');
  const [onboardError, setOnboardError] = useState('');

  // Subscription edit modal state
  const [editingGarage, setEditingGarage] = useState<Garage | null>(null);
  const [editPlan, setEditPlan] = useState<SubscriptionPlan>('Growth');
  const [editStatus, setEditStatus] = useState<SubscriptionStatus>('Active');
  const [editReason, setEditReason] = useState('');
  const [subError, setSubError] = useState('');

  const unreadCount = notifications.filter(
    (n) => n.recipientUserId === currentUser.id && !n.read
  ).length;

  // Platform-level aggregates (FR-DASH-05: counts by subscription status, active garages & billed jobs)
  const metrics = useMemo(() => {
    const byStatus: Record<SubscriptionStatus, number> = {
      Trial: 0,
      Active: 0,
      'Past Due': 0,
      Suspended: 0,
      Archived: 0,
    };
    garages.forEach((g) => {
      byStatus[g.subscriptionStatus] = (byStatus[g.subscriptionStatus] || 0) + 1;
    });
    const activeGarageIds = new Set(
      garages
        .filter((g) => g.subscriptionStatus === 'Active' || g.subscriptionStatus === 'Trial')
        .map((g) => g.id)
    );
    const billedJobsCount = invoices.filter(
      (i) => i.status === 'Issued' && activeGarageIds.has(i.garageId)
    ).length;
    const totalJobsCount = jobs.filter((j) => activeGarageIds.has(j.garageId)).length;

    return {
      totalGarages: garages.length,
      byStatus,
      billedJobsCount,
      totalJobsCount,
    };
  }, [garages, invoices, jobs]);

  const filteredGarages = useMemo(() => {
    return garages.filter((g) => {
      if (statusFilter !== 'All' && g.subscriptionStatus !== statusFilter) return false;
      if (!garageQuery.trim()) return true;
      const q = garageQuery.trim().toLowerCase();
      return (
        g.name.toLowerCase().includes(q) ||
        g.city.toLowerCase().includes(q) ||
        g.ownerName.toLowerCase().includes(q)
      );
    });
  }, [garages, garageQuery, statusFilter]);

  const platformUsers = useMemo(() => {
    return users.filter((u) => u.role === 'super_admin' || u.role === 'admin');
  }, [users]);

  const filteredAudits = useMemo(() => {
    return auditLogs.filter((entry) => {
      if (auditScope === 'tenancy') {
        const isTenancy =
          entry.entityType === 'Garage' ||
          entry.action.toLowerCase().includes('subscription') ||
          entry.action.toLowerCase().includes('onboard');
        if (!isTenancy) return false;
      } else if (auditScope === 'security') {
        const isSec =
          entry.entityType === 'TenantSecurity' ||
          entry.action.toLowerCase().includes('403') ||
          entry.action.toLowerCase().includes('login') ||
          entry.action.toLowerCase().includes('staff');
        if (!isSec) return false;
      }
      if (!auditQuery.trim()) return true;
      const q = auditQuery.trim().toLowerCase();
      return (
        entry.action.toLowerCase().includes(q) ||
        entry.actorName.toLowerCase().includes(q) ||
        entry.entityId.toLowerCase().includes(q) ||
        entry.details.toLowerCase().includes(q)
      );
    });
  }, [auditLogs, auditQuery, auditScope]);

  const handleOnboardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setOnboardError('');
    const res = onboardGarage({
      name: formName,
      city: formCity,
      address: formAddress,
      contactNumber: formContact,
      ownerName: formOwnerName,
      ownerEmail: formOwnerEmail,
      ownerMobile: formOwnerMobile,
      plan: formPlan,
    });
    if (!res.ok) {
      setOnboardError(res.message);
      return;
    }
    setOnboardOpen(false);
    setFormName('');
    setFormAddress('');
    setFormContact('');
    setFormOwnerName('');
    setFormOwnerEmail('');
    setFormOwnerMobile('');
    setTab('garages');
  };

  const openManageSub = (g: Garage) => {
    setEditingGarage(g);
    setEditPlan(g.subscriptionPlan);
    setEditStatus(g.subscriptionStatus);
    setEditReason('');
    setSubError('');
  };

  const handleSaveSub = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGarage) return;
    setSubError('');
    const res = updateGarageSubscription(editingGarage.id, editPlan, editStatus, editReason);
    if (!res.ok) {
      setSubError(res.message);
      return;
    }
    setEditingGarage(null);
  };

  const navItems: Array<{ id: SuperTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'dashboard', label: 'Platform Dashboard', icon: LayoutDashboard },
    { id: 'garages', label: 'Garages & Subscriptions', icon: Building2 },
    { id: 'users', label: 'Platform Users', icon: Users },
    { id: 'audit', label: 'Platform Audit Log', icon: ShieldCheck },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface">
      {/* Mobile Header */}
      <header className="lg:hidden bg-light-surface-container-lowest border-b border-light-outline-variant px-4 py-3 flex items-center justify-between no-print">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-light-secondary text-light-on-secondary flex items-center justify-center font-headline font-bold">
            S
          </div>
          <span className="font-headline text-sm font-bold">VSMS Platform Ops</span>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={tab}
            onChange={(e) => setTab(e.target.value as SuperTab)}
            className="min-h-[36px] px-2 rounded border border-light-outline-variant bg-white text-xs font-semibold"
          >
            {navItems.map((n) => (
              <option key={n.id} value={n.id}>
                {n.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={logout}
            aria-label="Sign out"
            className="p-2 border border-light-outline-variant rounded-lg"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Persistent Super Admin Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 min-h-screen bg-light-surface-container-lowest border-r border-light-outline-variant flex-col justify-between p-4 no-print">
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-2.5 px-2 py-1">
            <div className="w-9 h-9 rounded-lg bg-light-secondary text-light-on-secondary flex items-center justify-center font-headline font-bold">
              S
            </div>
            <div className="min-w-0">
              <p className="font-headline text-sm font-bold text-light-on-surface truncate">
                VSMS Platform
              </p>
              <p className="text-[11px] font-semibold text-light-secondary">
                Super Admin Console
              </p>
            </div>
          </div>

          <nav aria-label="Super Admin navigation" className="flex flex-col gap-1">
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
                      ? 'bg-light-secondary-container text-light-on-secondary-container'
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
            <div className="w-9 h-9 rounded-full bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center text-xs font-semibold shrink-0">
              {currentUser.initials}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-light-on-surface truncate">
                {currentUser.name}
              </p>
              <p className="text-[11px] text-light-on-surface-variant">Platform Operator</p>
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

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 flex flex-col gap-6 no-print">
        {/* Privacy Boundary Callout */}
        <div className="p-3.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 text-xs text-light-on-surface-variant">
            <Lock className="w-4 h-4 text-light-secondary shrink-0 mt-0.5 sm:mt-0" />
            <span>
              <strong className="text-light-on-surface">Tenant Data Isolation Active:</strong> Platform operators manage garage onboarding, subscriptions, and audit trails without standing access to workshop customers, vehicles, or invoice payloads.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setOnboardOpen(true)}
            className="min-h-[38px] px-4 rounded-lg bg-light-primary text-light-on-primary text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 hover:opacity-95"
          >
            <Plus className="w-4 h-4" />
            <span>Onboard garage</span>
          </button>
        </div>

        {tab === 'dashboard' && (
          <div className="flex flex-col gap-6">
            <div>
              <h1 className="font-headline text-2xl font-bold text-light-on-surface">
                Platform Operations Overview
              </h1>
              <p className="text-sm text-light-on-surface-variant">
                Multi-garage subscription health, onboarding velocity, and North Star billed jobs (IST).
              </p>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-light-on-surface-variant">
                  Total Onboarded Garages
                </p>
                <p className="font-headline text-3xl font-bold text-light-on-surface mt-2 tabular-nums">
                  {metrics.totalGarages}
                </p>
                <p className="text-xs text-light-on-surface-variant mt-1">
                  {metrics.byStatus.Active} Active · {metrics.byStatus.Trial} Trial
                </p>
              </div>

              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-light-on-surface-variant">
                  Billed Service Jobs (North Star)
                </p>
                <p className="font-headline text-3xl font-bold text-light-primary mt-2 tabular-nums">
                  {metrics.billedJobsCount}
                </p>
                <p className="text-xs text-light-on-surface-variant mt-1">
                  Issued invoices across active & trial tenants
                </p>
              </div>

              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-light-on-surface-variant">
                  Active Job Cards (Platform)
                </p>
                <p className="font-headline text-3xl font-bold text-light-secondary mt-2 tabular-nums">
                  {metrics.totalJobsCount}
                </p>
                <p className="text-xs text-light-on-surface-variant mt-1">
                  Aggregated volume, zero PII exposure
                </p>
              </div>

              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-light-on-surface-variant">
                  At-Risk / Suspended
                </p>
                <p className="font-headline text-3xl font-bold text-warning mt-2 tabular-nums">
                  {metrics.byStatus['Past Due'] + metrics.byStatus.Suspended}
                </p>
                <p className="text-xs text-light-on-surface-variant mt-1">
                  {metrics.byStatus['Past Due']} Past Due · {metrics.byStatus.Suspended} Suspended
                </p>
              </div>
            </div>

            {/* Subscription State Machine Breakdown */}
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-headline text-base font-bold text-light-on-surface">
                    Subscription State Distribution
                  </h2>
                  <p className="text-xs text-light-on-surface-variant">
                    Backend entitlement state machine: Trial → Active → Past Due → Suspended → Archived
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('garages')}
                  className="text-xs font-semibold text-light-primary hover:underline whitespace-nowrap shrink-0"
                >
                  Manage subscriptions
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {SUBSCRIPTION_STATUSES.map((st) => (
                  <div
                    key={st}
                    className="p-3.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/60 flex flex-col gap-2"
                  >
                    <StatusBadge status={st} size="sm" />
                    <p className="font-headline text-2xl font-bold tabular-nums text-light-on-surface">
                      {metrics.byStatus[st]}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Garage Health Table */}
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-light-outline-variant flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-headline text-base font-bold text-light-on-surface">
                    Tenant Health & Activation (K-01)
                  </h2>
                  <p className="text-xs text-light-on-surface-variant">
                    Activation threshold: ≥ 5 issued invoices within 14 days of go-live
                  </p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-light-surface-container-low text-xs font-semibold text-light-on-surface-variant border-b border-light-outline-variant">
                      <th className="py-3 px-4">Garage</th>
                      <th className="py-3 px-4">Owner</th>
                      <th className="py-3 px-4">Plan</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Staff</th>
                      <th className="py-3 px-4 text-right">Billed Jobs</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {garages.map((g) => {
                      const staffCount = users.filter((u) => u.garageId === g.id).length;
                      const billedCount = invoices.filter(
                        (i) => i.garageId === g.id && i.status === 'Issued'
                      ).length;
                      return (
                        <tr key={g.id} className="hover:bg-light-surface-container-low/50">
                          <td className="py-3.5 px-4">
                            <p className="font-semibold text-light-on-surface">{g.name}</p>
                            <p className="text-xs text-light-on-surface-variant">
                              {g.city} · Created {g.createdAt}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-light-on-surface-variant">
                            {g.ownerName}
                          </td>
                          <td className="py-3.5 px-4 text-xs font-semibold text-light-on-surface">
                            {g.subscriptionPlan}
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusBadge status={g.subscriptionStatus} />
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums text-xs font-semibold">
                            {staffCount}
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums text-xs font-semibold">
                            {billedCount}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => openManageSub(g)}
                              className="px-3 py-1.5 rounded-lg border border-light-outline-variant text-xs font-semibold hover:bg-light-surface-container-low whitespace-nowrap"
                            >
                              Subscription
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {tab === 'garages' && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="font-headline text-2xl font-bold text-light-on-surface">
                  Garages & Subscriptions
                </h1>
                <p className="text-sm text-light-on-surface-variant">
                  Create workshop tenants, invite the first Admin, and enforce subscription state rules.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOnboardOpen(true)}
                className="min-h-[44px] px-4 rounded-lg bg-light-primary text-light-on-primary text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Onboard new garage</span>
              </button>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={garageQuery}
                  onChange={(e) => setGarageQuery(e.target.value)}
                  placeholder="Search by garage name, city, or owner..."
                  className="w-full min-h-[42px] pl-10 pr-4 rounded-lg border border-light-outline-variant bg-white text-sm focus:border-light-primary focus:outline-none"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'All' | SubscriptionStatus)}
                className="min-h-[42px] px-3.5 rounded-lg border border-light-outline-variant bg-white text-sm font-medium"
              >
                <option value="All">All statuses</option>
                {SUBSCRIPTION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {filteredGarages.length === 0 ? (
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-10 text-center">
                <p className="text-sm font-semibold text-light-on-surface">
                  No garages match the current filter.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredGarages.map((g) => {
                  const staffCount = users.filter((u) => u.garageId === g.id).length;
                  const billedCount = invoices.filter(
                    (i) => i.garageId === g.id && i.status === 'Issued'
                  ).length;
                  return (
                    <div
                      key={g.id}
                      className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col gap-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h2 className="font-headline text-lg font-bold text-light-on-surface truncate">
                            {g.name}
                          </h2>
                          <p className="text-xs text-light-on-surface-variant">
                            {g.address}
                          </p>
                        </div>
                        <StatusBadge status={g.subscriptionStatus} size="md" />
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 border-y border-light-outline-variant/60 text-xs">
                        <div>
                          <span className="text-light-on-surface-variant block">Plan</span>
                          <span className="font-semibold text-light-on-surface">
                            {g.subscriptionPlan}
                          </span>
                        </div>
                        <div>
                          <span className="text-light-on-surface-variant block">Owner</span>
                          <span className="font-semibold text-light-on-surface">{g.ownerName}</span>
                        </div>
                        <div>
                          <span className="text-light-on-surface-variant block">Staff seats</span>
                          <span className="font-semibold text-light-on-surface tabular-nums">
                            {staffCount}
                          </span>
                        </div>
                        <div>
                          <span className="text-light-on-surface-variant block">Billed jobs</span>
                          <span className="font-semibold text-light-on-surface tabular-nums">
                            {billedCount}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs text-light-on-surface-variant">
                        <span className="font-mono">{g.id} · {g.contactNumber}</span>
                        <button
                          type="button"
                          onClick={() => openManageSub(g)}
                          className="min-h-[38px] px-3.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-semibold flex items-center gap-1.5 hover:bg-light-surface-container whitespace-nowrap shrink-0"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          <span>Manage subscription</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'users' && (
          <div className="flex flex-col gap-5">
            <div>
              <h1 className="font-headline text-2xl font-bold text-light-on-surface">
                Platform & Garage Admin Accounts
              </h1>
              <p className="text-sm text-light-on-surface-variant">
                Platform-level identities for Super Admins and primary Garage Admins (FR-AUTH-09 two-step readiness).
              </p>
            </div>

            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-light-surface-container-low text-xs font-semibold text-light-on-surface-variant border-b border-light-outline-variant">
                      <th className="py-3 px-4">User</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4">Tenant</th>
                      <th className="py-3 px-4">Contact</th>
                      <th className="py-3 px-4">Account Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {platformUsers.map((u) => {
                      const gName = u.garageId
                        ? garages.find((g) => g.id === u.garageId)?.name || u.garageId
                        : 'Platform Scope';
                      return (
                        <tr key={u.id} className="hover:bg-light-surface-container-low/50">
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-light-surface-container-high flex items-center justify-center text-xs font-bold">
                                {u.initials}
                              </div>
                              <span className="font-semibold text-light-on-surface">{u.name}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-xs font-semibold uppercase tracking-wide text-light-on-surface-variant">
                            {u.role.replace('_', ' ')}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-light-on-surface">{gName}</td>
                          <td className="py-3.5 px-4 text-xs text-light-on-surface-variant">
                            {u.email} · {u.mobile}
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusBadge status={u.status} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === 'audit' && (
          <div className="flex flex-col gap-5">
            <div>
              <h1 className="font-headline text-2xl font-bold text-light-on-surface">
                Platform Audit Log (Append-Only)
              </h1>
              <p className="text-sm text-light-on-surface-variant">
                Immutable governance log covering garage onboarding, subscription state changes, and blocked cross-tenant attempts (PRD Section 18).
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={auditQuery}
                  onChange={(e) => setAuditQuery(e.target.value)}
                  placeholder="Filter audit entries by actor, action, entity or reason..."
                  className="w-full min-h-[42px] pl-10 pr-4 rounded-lg border border-light-outline-variant bg-white text-sm focus:border-light-primary focus:outline-none"
                />
              </div>
              <select
                value={auditScope}
                onChange={(e) => setAuditScope(e.target.value as 'all' | 'tenancy' | 'security')}
                className="min-h-[42px] px-3.5 rounded-lg border border-light-outline-variant bg-white text-sm font-medium"
              >
                <option value="all">All platform & tenant events</option>
                <option value="tenancy">Onboarding & subscriptions</option>
                <option value="security">Security, auth & 403 events</option>
              </select>
            </div>

            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-light-surface-container-low text-xs font-semibold text-light-on-surface-variant border-b border-light-outline-variant">
                      <th className="py-3 px-4">Timestamp (IST)</th>
                      <th className="py-3 px-4">Actor</th>
                      <th className="py-3 px-4">Action</th>
                      <th className="py-3 px-4">Entity</th>
                      <th className="py-3 px-4">Details & Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {filteredAudits.map((entry) => (
                      <tr key={entry.id} className="hover:bg-light-surface-container-low/40">
                        <td className="py-3 px-4 text-xs font-mono text-light-on-surface-variant whitespace-nowrap">
                          {entry.timestamp}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <span className="font-semibold text-light-on-surface block">
                            {entry.actorName}
                          </span>
                          <span className="text-light-on-surface-variant uppercase">
                            {entry.actorRole.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold text-light-on-surface">
                          {entry.action}
                        </td>
                        <td className="py-3 px-4 text-xs font-mono text-light-on-surface-variant">
                          {entry.entityType}: {entry.entityId}
                        </td>
                        <td className="py-3 px-4 text-xs text-light-on-surface">
                          <p>{entry.details}</p>
                          {entry.reason && (
                            <p className="text-light-on-surface-variant mt-0.5">
                              Reason: <span className="font-medium">{entry.reason}</span>
                            </p>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Onboard New Garage Modal (FR-TEN-01) */}
      {onboardOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 no-print">
          <div className="bg-white border border-light-outline-variant rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-headline text-lg font-bold text-light-on-surface">
                  Onboard New Garage
                </h2>
                <p className="text-xs text-light-on-surface-variant">
                  Creates tenant workspace in Trial status and invites First Garage Admin.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOnboardOpen(false)}
                aria-label="Close modal"
                className="p-2 rounded-lg hover:bg-light-surface-container-low"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {onboardError && (
              <div className="p-3 rounded-lg bg-light-error-container text-light-on-error-container text-xs font-medium">
                {onboardError}
              </div>
            )}

            <form onSubmit={handleOnboardSubmit} className="flex flex-col gap-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold">Garage name *</span>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Deccan Pitstop"
                    className="min-h-[40px] px-3 rounded-lg border border-light-outline-variant text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold">City *</span>
                  <input
                    type="text"
                    required
                    value={formCity}
                    onChange={(e) => setFormCity(e.target.value)}
                    className="min-h-[40px] px-3 rounded-lg border border-light-outline-variant text-sm"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold">Workshop address *</span>
                <input
                  type="text"
                  required
                  value={formAddress}
                  onChange={(e) => setFormAddress(e.target.value)}
                  placeholder="Lane 4, Shivajinagar, Pune 411005"
                  className="min-h-[40px] px-3 rounded-lg border border-light-outline-variant text-sm"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold">Workshop contact *</span>
                  <input
                    type="tel"
                    required
                    value={formContact}
                    onChange={(e) => setFormContact(e.target.value)}
                    placeholder="+91 20 2555 0192"
                    className="min-h-[40px] px-3 rounded-lg border border-light-outline-variant text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold">Subscription plan *</span>
                  <select
                    value={formPlan}
                    onChange={(e) => setFormPlan(e.target.value as SubscriptionPlan)}
                    className="min-h-[40px] px-3 rounded-lg border border-light-outline-variant text-sm bg-white"
                  >
                    {PLANS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="pt-2 border-t border-light-outline-variant/60 flex flex-col gap-3">
                <p className="text-xs font-bold uppercase tracking-wide text-light-secondary">
                  First Garage Admin Invitation
                </p>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold">Owner / Admin full name *</span>
                  <input
                    type="text"
                    required
                    value={formOwnerName}
                    onChange={(e) => setFormOwnerName(e.target.value)}
                    placeholder="Vikram Joshi"
                    className="min-h-[40px] px-3 rounded-lg border border-light-outline-variant text-sm"
                  />
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold">Admin email *</span>
                    <input
                      type="email"
                      required
                      value={formOwnerEmail}
                      onChange={(e) => setFormOwnerEmail(e.target.value)}
                      placeholder="vikram@deccanpitstop.in"
                      className="min-h-[40px] px-3 rounded-lg border border-light-outline-variant text-sm"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold">Admin mobile *</span>
                    <input
                      type="tel"
                      required
                      value={formOwnerMobile}
                      onChange={(e) => setFormOwnerMobile(e.target.value)}
                      placeholder="+91 98230 99812"
                      className="min-h-[40px] px-3 rounded-lg border border-light-outline-variant text-sm"
                    />
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOnboardOpen(false)}
                  className="min-h-[40px] px-4 rounded-lg border border-light-outline-variant text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-4 rounded-lg bg-light-primary text-light-on-primary text-xs font-semibold flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Create garage & invite Admin</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage Subscription Modal (FR-TEN-04) */}
      {editingGarage && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 no-print">
          <div className="bg-white border border-light-outline-variant rounded-xl max-w-md w-full p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-headline text-lg font-bold text-light-on-surface">
                  Manage Subscription
                </h2>
                <p className="text-xs text-light-on-surface-variant">{editingGarage.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingGarage(null)}
                aria-label="Close modal"
                className="p-2 rounded-lg hover:bg-light-surface-container-low"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {subError && (
              <div className="p-3 rounded-lg bg-light-error-container text-light-on-error-container text-xs font-medium">
                {subError}
              </div>
            )}

            <form onSubmit={handleSaveSub} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold">Subscription Plan</span>
                <select
                  value={editPlan}
                  onChange={(e) => setEditPlan(e.target.value as SubscriptionPlan)}
                  className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant text-sm bg-white"
                >
                  {PLANS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold">Subscription Status</span>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as SubscriptionStatus)}
                  className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant text-sm bg-white"
                >
                  {SUBSCRIPTION_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>

              {(editStatus === 'Suspended' || editStatus === 'Archived') && (
                <div className="p-3 rounded-lg bg-warning-container text-on-warning-container text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Setting status to <strong>{editStatus}</strong> blocks new bookings and job creation immediately. Customers see the garage as temporarily unavailable while Admin keeps read-only export access.
                  </span>
                </div>
              )}

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold">Audit reason (mandatory) *</span>
                <textarea
                  rows={2}
                  required
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  placeholder="e.g. Verified NEFT subscription settlement / Non-payment beyond 14-day grace"
                  className="p-3 rounded-lg border border-light-outline-variant text-sm"
                />
              </label>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingGarage(null)}
                  className="min-h-[40px] px-4 rounded-lg border border-light-outline-variant text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-4 rounded-lg bg-light-primary text-light-on-primary text-xs font-semibold"
                >
                  Update subscription
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <NotificationsDrawer open={notifOpen} onClose={() => setNotifOpen(false)} />
    </div>
  );
}
