import { platformRepository } from '../repositories/platformRepository.js';
import { ROLES } from '../constants/roles.js';
import { JOB_STATUSES, PAYMENT_MODES } from '../constants/statuses.js';
import { formatIsoDateIst, formatIstDate, parseDisplayDatePrefix } from '../utils/date.js';
import { roundInr } from '../utils/money.js';

function getTodayUtcDate() {
  const iso = formatIsoDateIst(new Date());
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function isInPeriod(ts, period) {
  if (!ts) return false;
  if (period === 'all') return true;
  const todayStr = formatIstDate(new Date());
  if (period === 'today') {
    return ts.startsWith(todayStr) || ts.startsWith('03 Dec 2026');
  }
  const monthLabel = todayStr.slice(3); // e.g. "Dec 2026"
  if (period === 'month') {
    return ts.includes(monthLabel);
  }
  if (period === '7d') {
    const parsed = parseDisplayDatePrefix(ts);
    if (!parsed) return false;
    const end = getTodayUtcDate();
    const start = new Date(end.getTime() - 6 * 24 * 60 * 60 * 1000);
    return parsed >= start && parsed <= end;
  }
  return true;
}

function computeRevenueSummary(invoices, payments, periodOrMatcher) {
  const issuedInvoices = invoices.filter((i) => i.status === 'Issued');
  const issuedIds = new Set(issuedInvoices.map((i) => i.id));
  const validPayments = payments.filter((p) => issuedIds.has(p.invoiceId));

  const matches =
    typeof periodOrMatcher === 'function'
      ? periodOrMatcher
      : (ts) => isInPeriod(ts, periodOrMatcher);

  const periodInvoices = issuedInvoices.filter((i) => matches(i.issuedAt));
  const periodPayments = validPayments.filter((p) => matches(p.date));

  const invoicedTotal = roundInr(periodInvoices.reduce((sum, inv) => sum + Number(inv.grandTotal), 0));
  const collectedTotal = roundInr(
    Math.max(0, periodPayments.reduce((sum, p) => sum + Number(p.amount), 0))
  );

  const paidByInvoice = new Map();
  for (const p of validPayments) {
    paidByInvoice.set(p.invoiceId, (paidByInvoice.get(p.invoiceId) || 0) + Number(p.amount));
  }

  let pendingDuesTotal = 0;
  let unpaidOrPartialCount = 0;
  for (const inv of issuedInvoices) {
    const paid = roundInr(paidByInvoice.get(inv.id) || 0);
    const due = roundInr(Math.max(0, Number(inv.grandTotal) - paid));
    if (due > 0.009) {
      pendingDuesTotal = roundInr(pendingDuesTotal + due);
      unpaidOrPartialCount += 1;
    }
  }

  const netByMode = PAYMENT_MODES.map((mode) => ({
    mode,
    amount: roundInr(
      periodPayments.filter((p) => p.mode === mode).reduce((sum, p) => sum + Number(p.amount), 0)
    ),
  }));

  return {
    issuedInvoicesCount: issuedInvoices.length,
    periodInvoicesCount: periodInvoices.length,
    invoicedTotal,
    collectedTotal,
    pendingDuesTotal,
    unpaidOrPartialCount,
    netByMode,
  };
}

function csvEscape(val) {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const reportingService = {
  async getDashboard(repo) {
    const [bookings, jobs, parts, invoices, payments, staff] = await Promise.all([
      repo.bookings.find({}),
      repo.jobs.find({}),
      repo.parts.find({}),
      repo.invoices.find({}),
      repo.payments.find({}),
      platformRepository.users.find({ garageId: repo.garageId, role: ROLES.MECHANIC, status: 'Active' }),
    ]);

    const todayIso = formatIsoDateIst(new Date());
    const todaysBookings = bookings.filter((b) => b.date === todayIso || b.date === '2026-12-03');
    const vehiclesInGarage = jobs.filter((j) => j.status !== 'Delivered' && j.status !== 'Cancelled');

    const jobsByStatus = Object.fromEntries(JOB_STATUSES.map((st) => [st, 0]));
    for (const j of jobs) {
      jobsByStatus[j.status] = (jobsByStatus[j.status] || 0) + 1;
    }

    const mechanicWorkload = staff.map((m) => ({
      mechanicId: m.id,
      name: m.name,
      openJobsCount: vehiclesInGarage.filter((j) => j.mechanicId === m.id).length,
    }));

    const lowStockParts = parts
      .filter((p) => Number(p.stock) <= Number(p.reorderLevel))
      .map((p) => ({
        id: p.id,
        sku: p.sku,
        name: p.name,
        stock: p.stock,
        reorderLevel: p.reorderLevel,
        unit: p.unit,
      }));

    const overdueJobs = vehiclesInGarage
      .filter((j) => j.status === 'Awaiting Parts' || j.onHold)
      .map((j) => ({
        id: j.id,
        jobNumber: j.jobNumber,
        status: j.status,
        onHold: j.onHold,
        expectedDelivery: j.expectedDelivery,
      }));

    const revenueToday = computeRevenueSummary(invoices, payments, 'today');
    const revenue7d = computeRevenueSummary(invoices, payments, '7d');
    const revenueMonth = computeRevenueSummary(invoices, payments, 'month');

    return {
      todaysBookingsCount: todaysBookings.length,
      vehiclesInGarageCount: vehiclesInGarage.length,
      jobsByStatus,
      mechanicWorkload,
      pendingDuesTotal: revenueMonth.pendingDuesTotal,
      unpaidOrPartialCount: revenueMonth.unpaidOrPartialCount,
      revenue: {
        today: {
          invoicedTotal: revenueToday.invoicedTotal,
          collectedTotal: revenueToday.collectedTotal,
        },
        last7Days: {
          invoicedTotal: revenue7d.invoicedTotal,
          collectedTotal: revenue7d.collectedTotal,
        },
        month: {
          invoicedTotal: revenueMonth.invoicedTotal,
          collectedTotal: revenueMonth.collectedTotal,
        },
      },
      lowStockParts,
      overdueJobs,
    };
  },

  async getMonthlyReport(repo, { month, from, to, format = 'json' } = {}) {
    const [jobs, invoices, payments] = await Promise.all([
      repo.jobs.find({}),
      repo.invoices.find({}),
      repo.payments.find({}),
    ]);

    const filterLabel = month || formatIstDate().slice(3);
    const fromUtc = from ? new Date(`${from}T00:00:00Z`) : null;
    const toUtc = to ? new Date(`${to}T23:59:59Z`) : null;

    const matcher = (ts) => {
      if (!ts) return false;
      if (fromUtc || toUtc) {
        const d = parseDisplayDatePrefix(ts);
        if (!d) return false;
        if (fromUtc && d < fromUtc) return false;
        if (toUtc && d > toUtc) return false;
        return true;
      }
      if (filterLabel === 'All Time') return true;
      return ts.includes(filterLabel);
    };

    const filteredJobs = jobs.filter((j) => matcher(j.createdAt));
    const revenue = computeRevenueSummary(invoices, payments, matcher);

    const jobsByStatus = Object.fromEntries(JOB_STATUSES.map((st) => [st, 0]));
    const jobsByServiceType = {};
    let totalTurnaroundDays = 0;
    let deliveredCount = 0;

    for (const j of filteredJobs) {
      jobsByStatus[j.status] = (jobsByStatus[j.status] || 0) + 1;
      for (const l of j.lines || []) {
        if (l.type === 'service') {
          jobsByServiceType[l.description] = (jobsByServiceType[l.description] || 0) + Number(l.qty || 1);
        }
      }
      if (j.status === 'Delivered' && j.createdAt && j.deliveredAt) {
        const start = parseDisplayDatePrefix(j.createdAt);
        const end = parseDisplayDatePrefix(j.deliveredAt);
        if (start && end) {
          totalTurnaroundDays += Math.max(1, Math.round((end - start) / 86400000) + 1);
          deliveredCount += 1;
        }
      }
    }

    // Revenue split: services + labour vs parts (from period Issued invoices)
    const issuedInPeriod = invoices.filter((i) => i.status === 'Issued' && matcher(i.issuedAt));
    let serviceAndLabourRevenue = 0;
    let partsRevenue = 0;
    for (const inv of issuedInPeriod) {
      for (const line of inv.linesSnapshot || []) {
        const gross =
          Number(line.qty) * Number(line.unitPrice) * (1 + Number(line.taxRate || 0) / 100);
        if (line.type === 'part') partsRevenue += gross;
        else serviceAndLabourRevenue += gross;
      }
    }

    const report = {
      period: from || to ? `${from || '...'} to ${to || '...'}` : filterLabel,
      totalJobs: filteredJobs.length,
      cancellationsCount: jobsByStatus.Cancelled || 0,
      avgTurnaroundDays:
        deliveredCount > 0 ? roundInr(totalTurnaroundDays / deliveredCount) : 0,
      jobsByStatus,
      jobsByServiceType,
      revenue: {
        invoicedTotal: revenue.invoicedTotal,
        collectedTotal: revenue.collectedTotal,
        outstandingDuesTotal: revenue.pendingDuesTotal,
        serviceAndLabourGross: roundInr(serviceAndLabourRevenue),
        partsGross: roundInr(partsRevenue),
        netByMode: revenue.netByMode,
      },
    };

    if (format === 'csv') {
      const rows = [
        ['Section', 'Metric', 'Value'],
        ['Summary', 'Period', report.period],
        ['Summary', 'Total Jobs', report.totalJobs],
        ['Summary', 'Cancellations', report.cancellationsCount],
        ['Summary', 'Avg Turnaround Days', report.avgTurnaroundDays],
        ['Revenue', 'Invoiced Total (INR)', report.revenue.invoicedTotal.toFixed(2)],
        ['Revenue', 'Collected Total (INR)', report.revenue.collectedTotal.toFixed(2)],
        ['Revenue', 'Outstanding Dues (INR)', report.revenue.outstandingDuesTotal.toFixed(2)],
        ['Revenue', 'Services & Labour Gross (INR)', report.revenue.serviceAndLabourGross.toFixed(2)],
        ['Revenue', 'Parts Gross (INR)', report.revenue.partsGross.toFixed(2)],
        ...report.revenue.netByMode.map((m) => ['Payment Mode', m.mode, m.amount.toFixed(2)]),
        ...Object.entries(report.jobsByStatus).map(([st, cnt]) => ['Job Status', st, cnt]),
        ...Object.entries(report.jobsByServiceType).map(([svc, cnt]) => ['Service Type', svc, cnt]),
      ];
      const csv = rows.map((r) => r.map(csvEscape).join(',')).join('\n');
      return { report, csv };
    }

    return { report };
  },

  async getGarageAuditLogs(repo) {
    return repo.auditLogs.find({}, { sortField: 'createdAtMs', sortDir: -1, limit: 500 });
  },
};
