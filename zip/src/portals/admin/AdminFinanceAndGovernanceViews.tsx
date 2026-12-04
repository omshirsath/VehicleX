import React, { useState } from 'react';
import { Download, ShieldAlert, UserPlus, CheckCircle2 } from 'lucide-react';
import { useVsms } from '../../context/VsmsContext';
import { Invoice } from '../../types/vsms';
import { formatInrFixed, StatusBadge } from '../../components/StatusBadge';
import { computeGarageRevenue } from '../../utils/revenue';

export function AdminInvoicesView({ onOpenInvoice }: { onOpenInvoice: (inv: Invoice) => void }) {
  const { activeGarage, invoices, payments, customers, vehicles } = useVsms();
  const [filter, setFilter] = useState<'all' | 'pending' | 'paid'>('all');

  const garageInvoices = invoices.filter((i) => i.garageId === activeGarage.id);
  const filtered = garageInvoices.filter((i) => {
    if (filter === 'pending') return i.status === 'Issued' && i.paymentStatus !== 'Paid';
    if (filter === 'paid') return i.status === 'Issued' && i.paymentStatus === 'Paid';
    return true;
  });

  const rev = computeGarageRevenue(activeGarage.id, invoices, payments, 'all');

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-2xl font-bold">Invoices & pending dues</h1>
          <p className="text-sm text-light-on-surface-variant">
            Total outstanding dues: <span className="font-mono font-bold text-light-primary">{formatInrFixed(rev.pendingDuesTotal)}</span>
          </p>
        </div>
        <div className="flex gap-1.5 p-1 bg-light-surface-container-low rounded-lg">
          {(['all', 'pending', 'paid'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize ${
                filter === k ? 'bg-white text-light-primary shadow-xs' : 'text-light-on-surface-variant'
              }`}
            >
              {k}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-light-outline-variant rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
              <th className="px-4 py-3 text-xs font-semibold">Invoice / Job</th>
              <th className="px-4 py-3 text-xs font-semibold">Customer & Vehicle</th>
              <th className="px-4 py-3 text-xs font-semibold">Status</th>
              <th className="px-4 py-3 text-xs font-semibold text-right">Grand Total</th>
              <th className="px-4 py-3 text-xs font-semibold text-right">Balance Due</th>
              <th className="px-4 py-3 text-xs font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant">
            {filtered.map((inv) => {
              const c = customers.find((x) => x.id === inv.customerId);
              const v = vehicles.find((x) => x.id === inv.vehicleId);
              const paid = payments.filter((p) => p.invoiceId === inv.id).reduce((s, p) => s + p.amount, 0);
              const due = inv.status === 'Cancelled' ? 0 : Math.max(0, inv.grandTotal - paid);
              return (
                <tr key={inv.id}>
                  <td className="px-4 py-3">
                    <p className="font-mono text-sm font-semibold text-light-primary">{inv.invoiceNumber}</p>
                    <p className="font-mono text-xs text-light-on-surface-variant">{inv.jobNumber} · {inv.issuedAt}</p>
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <p className="font-medium">{c?.name}</p>
                    <p className="font-mono text-xs text-light-on-surface-variant">{v?.registrationNumber}</p>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      <StatusBadge status={inv.status} />
                      <StatusBadge status={inv.paymentStatus} />
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-sm text-right tabular-nums">{formatInrFixed(inv.grandTotal)}</td>
                  <td className="px-4 py-3 font-mono text-sm font-semibold text-right tabular-nums text-light-primary">
                    {formatInrFixed(due)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenInvoice(inv)}
                      className="px-3.5 py-1.5 rounded-lg bg-light-primary text-white text-xs font-semibold whitespace-nowrap"
                    >
                      Open / Pay
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminReportsView() {
  const { activeGarage, jobs, invoices, payments, showToast } = useVsms();
  const [month, setMonth] = useState('Dec 2026');

  const garageJobs = jobs.filter((j) => j.garageId === activeGarage.id);
  const periodJobs =
    month === 'All Time' ? garageJobs : garageJobs.filter((j) => j.createdAt.includes(month));
  const rev = computeGarageRevenue(activeGarage.id, invoices, payments, 'all', month);

  const exportCsv = () => {
    const rows = [
      ['InvoiceNumber', 'JobNumber', 'IssuedAt', 'GrandTotal', 'PaymentStatus'],
      ...rev.periodInvoices.map((i) => [
        i.invoiceNumber,
        i.jobNumber,
        `"${i.issuedAt}"`,
        i.grandTotal.toFixed(2),
        i.paymentStatus,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeGarage.name.replace(/\s+/g, '_')}_Report_${month.replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('success', 'CSV report downloaded.');
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-2xl font-bold">Monthly service & revenue reports</h1>
          <p className="text-sm text-light-on-surface-variant">
            Scoped strictly to {activeGarage.name} · Currency INR · Timezone IST
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select value={month} onChange={(e) => setMonth(e.target.value)} className="min-h-[40px] px-3 rounded-lg border border-light-outline-variant bg-white text-sm">
            <option>Dec 2026</option>
            <option>Nov 2026</option>
            <option>Aug 2026</option>
            <option>All Time</option>
          </select>
          <button
            type="button"
            onClick={exportCsv}
            className="min-h-[40px] px-4 rounded-lg bg-light-primary text-white text-sm font-semibold inline-flex items-center gap-2"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-light-outline-variant rounded-xl p-5">
          <span className="text-xs font-semibold text-light-on-surface-variant">Billed Jobs ({month})</span>
          <p className="font-headline text-3xl font-bold mt-1 tabular-nums">{rev.periodInvoices.length}</p>
          <p className="text-xs text-light-on-surface-variant mt-1">Out of {periodJobs.length} job cards in period</p>
        </div>
        <div className="bg-white border border-light-outline-variant rounded-xl p-5">
          <span className="text-xs font-semibold text-light-on-surface-variant">Invoiced Total (GST incl.)</span>
          <p className="font-headline text-3xl font-bold mt-1 tabular-nums">{formatInrFixed(rev.invoicedTotal)}</p>
          <p className="text-xs text-light-secondary mt-1">Cancelled invoices excluded</p>
        </div>
        <div className="bg-white border border-light-outline-variant rounded-xl p-5">
          <span className="text-xs font-semibold text-light-on-surface-variant">Collected Revenue ({month})</span>
          <p className="font-headline text-3xl font-bold text-success mt-1 tabular-nums">{formatInrFixed(rev.collectedTotal)}</p>
          <p className="text-xs text-light-error mt-1 tabular-nums">
            Total garage dues: {formatInrFixed(rev.pendingDuesTotal)}
          </p>
        </div>
      </div>

      <div className="bg-white border border-light-outline-variant rounded-xl p-5">
        <h2 className="font-headline text-base font-semibold mb-3">Collection by payment mode ({month})</h2>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {rev.netByMode.map((b) => (
            <div key={b.mode} className="p-3.5 rounded-lg bg-light-surface-container-low">
              <span className="text-xs text-light-on-surface-variant">{b.mode}</span>
              <p className="font-mono text-lg font-bold text-light-on-surface tabular-nums mt-0.5">{formatInrFixed(b.amount)}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminStaffView() {
  const { activeGarage, users, inviteStaff, toggleStaffStatus } = useVsms();
  const staff = users.filter((u) => u.garageId === activeGarage.id);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [role, setRole] = useState<'mechanic' | 'admin'>('mechanic');
  const [err, setErr] = useState('');

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-headline text-2xl font-bold">Staff & roles</h1>
        <p className="text-sm text-light-on-surface-variant">
          Invite Mechanics and Garage Admins · Last active Admin cannot be deactivated (FR-AUTH-07)
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setErr('');
          const r = inviteStaff({ name, email, mobile, role });
          if (!r.ok) setErr(r.message);
          else {
            setName('');
            setEmail('');
            setMobile('');
          }
        }}
        className="bg-white border border-light-outline-variant rounded-xl p-5 flex flex-col gap-3"
      >
        <h2 className="font-headline text-sm font-semibold">Invite garage staff</h2>
        {err && <p className="text-xs text-light-error">{err}</p>}
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          <input type="text" required placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} className="min-h-[40px] px-3 rounded border border-light-outline-variant text-sm" />
          <input type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="min-h-[40px] px-3 rounded border border-light-outline-variant text-sm" />
          <input type="text" required placeholder="Mobile" value={mobile} onChange={(e) => setMobile(e.target.value)} className="min-h-[40px] px-3 rounded border border-light-outline-variant font-mono text-sm" />
          <select value={role} onChange={(e) => setRole(e.target.value as 'mechanic' | 'admin')} className="min-h-[40px] px-3 rounded border border-light-outline-variant bg-white text-sm">
            <option value="mechanic">Mechanic</option>
            <option value="admin">Garage Admin</option>
          </select>
          <button type="submit" className="min-h-[40px] rounded-lg bg-light-primary text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5">
            <UserPlus className="w-4 h-4" /> Invite staff
          </button>
        </div>
      </form>

      <div className="bg-white border border-light-outline-variant rounded-xl overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
              <th className="px-4 py-3 text-xs font-semibold">Staff member</th>
              <th className="px-4 py-3 text-xs font-semibold">Role</th>
              <th className="px-4 py-3 text-xs font-semibold">Status</th>
              <th className="px-4 py-3 text-xs font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant">
            {staff.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3">
                  <p className="text-sm font-semibold">{s.name}</p>
                  <p className="font-mono text-xs text-light-on-surface-variant">{s.email} · {s.mobile}</p>
                </td>
                <td className="px-4 py-3 text-xs capitalize font-medium">{s.role}</td>
                <td className="px-4 py-3"><StatusBadge status={s.status} /></td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => {
                      const r = toggleStaffStatus(s.id);
                      if (!r.ok) setErr(r.message);
                    }}
                    className="text-xs font-semibold text-light-primary hover:underline"
                  >
                    {s.status === 'Active' ? 'Deactivate' : 'Reactivate'}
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

export function AdminSettingsAndAuditView() {
  const { activeGarage, garages, auditLogs, updateGarageSettings, testCrossTenantAccess } = useVsms();
  const [hours, setHours] = useState(activeGarage.workingHours);
  const [bays, setBays] = useState(activeGarage.baysCapacity);
  const [gstin, setGstin] = useState(activeGarage.gstin);
  const [upi, setUpi] = useState(activeGarage.upiId);
  const [footer, setFooter] = useState(activeGarage.invoiceFooter);
  const [tenantTestMsg, setTenantTestMsg] = useState('');

  const garageAudits = auditLogs.filter((a) => a.garageId === activeGarage.id);
  const otherGarage = garages.find((g) => g.id !== activeGarage.id);

  return (
    <div className="flex flex-col gap-8">
      <section className="bg-white border border-light-outline-variant rounded-xl p-6 flex flex-col gap-4">
        <h1 className="font-headline text-2xl font-bold">Garage settings — {activeGarage.name}</h1>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold">Working hours</span>
            <input type="text" value={hours} onChange={(e) => setHours(e.target.value)} className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant text-sm" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold">Service bays / slot capacity</span>
            <input type="number" min={1} value={bays} onChange={(e) => setBays(Number(e.target.value))} className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant font-mono text-sm" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold">GSTIN</span>
            <input type="text" value={gstin} onChange={(e) => setGstin(e.target.value)} className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant font-mono text-sm" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold">UPI ID (for invoice footer)</span>
            <input type="text" value={upi} onChange={(e) => setUpi(e.target.value)} className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant font-mono text-sm" />
          </label>
          <label className="sm:col-span-2 flex flex-col gap-1">
            <span className="text-xs font-semibold">Invoice footer terms</span>
            <input type="text" value={footer} onChange={(e) => setFooter(e.target.value)} className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant text-sm" />
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={() =>
              updateGarageSettings({
                workingHours: hours,
                baysCapacity: bays,
                gstin,
                upiId: upi,
                invoiceFooter: footer,
              })
            }
            className="min-h-[44px] px-5 rounded-lg bg-light-primary text-white text-sm font-semibold inline-flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" /> Save settings
          </button>

          {otherGarage && (
            <button
              type="button"
              onClick={() => {
                const res = testCrossTenantAccess(otherGarage.id);
                setTenantTestMsg(res.message);
              }}
              className="min-h-[40px] px-4 rounded-lg border border-light-outline-variant text-xs font-semibold text-light-on-surface hover:bg-light-surface-container-low inline-flex items-center gap-1.5"
            >
              <ShieldAlert className="w-4 h-4 text-warning" />
              Test Cross-Tenant Isolation ({otherGarage.name})
            </button>
          )}
        </div>
        {tenantTestMsg && (
          <div className="p-3 rounded-lg bg-light-error-container text-light-on-error-container text-xs font-mono">
            {tenantTestMsg}
          </div>
        )}
      </section>

      <section className="bg-white border border-light-outline-variant rounded-xl p-6 flex flex-col gap-3">
        <h2 className="font-headline text-lg font-bold">Append-only garage audit log</h2>
        <div className="divide-y divide-light-outline-variant">
          {garageAudits.map((a) => (
            <div key={a.id} className="py-3 flex flex-wrap items-start justify-between gap-2 text-xs">
              <div>
                <p className="font-semibold text-light-on-surface">
                  {a.action} · <span className="font-mono text-light-primary">{a.entityId}</span>
                </p>
                <p className="text-light-on-surface-variant mt-0.5">
                  {a.details} {a.reason ? `· Reason: "${a.reason}"` : ''}
                </p>
              </div>
              <div className="text-right font-mono text-[11px] text-light-on-surface-variant tabular-nums">
                <p>{a.actorName} ({a.actorRole})</p>
                <p>{a.timestamp}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
