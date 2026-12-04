import { Invoice, PaymentRecord } from '../types/vsms';

export type RevenuePeriod = 'today' | '7d' | 'month' | 'all';

export const CURRENT_BUSINESS_DATE_ISO = '2026-12-03';
export const CURRENT_BUSINESS_DATE_LABEL = '03 Dec 2026';
export const CURRENT_BUSINESS_MONTH_LABEL = 'Dec 2026';

const MONTH_INDEX: Record<string, number> = {
  Jan: 0,
  Feb: 1,
  Mar: 2,
  Apr: 3,
  May: 4,
  Jun: 5,
  Jul: 6,
  Aug: 7,
  Sep: 8,
  Oct: 9,
  Nov: 10,
  Dec: 11,
};

export function roundInr(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Parses timestamps like "03 Dec 2026, 10:20 AM" or "03 Dec 2026, 10:20 AM IST"
 * into UTC Date (date-only) for deterministic IST period comparisons.
 */
export function parseDisplayDatePrefix(timestamp: string): Date | null {
  const match = timestamp.trim().match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})/);
  if (!match) return null;
  const day = Number(match[1]);
  const monthIdx = MONTH_INDEX[match[2]];
  const year = Number(match[3]);
  if (monthIdx === undefined || Number.isNaN(day) || Number.isNaN(year)) return null;
  return new Date(Date.UTC(year, monthIdx, day));
}

export function isInRevenuePeriod(timestamp: string, period: RevenuePeriod): boolean {
  if (period === 'all') return true;
  if (period === 'today') return timestamp.startsWith(CURRENT_BUSINESS_DATE_LABEL);
  if (period === 'month') return timestamp.includes(CURRENT_BUSINESS_MONTH_LABEL);

  // '7d': 27 Nov 2026 .. 03 Dec 2026 inclusive
  const d = parseDisplayDatePrefix(timestamp);
  if (!d) return false;
  const end = new Date(Date.UTC(2026, 11, 3));
  const start = new Date(Date.UTC(2026, 11, 3 - 6));
  return d >= start && d <= end;
}

export interface GarageRevenueSummary {
  issuedInvoices: Invoice[];
  periodInvoices: Invoice[];
  periodPayments: PaymentRecord[];
  invoicedTotal: number;
  collectedTotal: number;
  pendingDuesTotal: number;
  unpaidOrPartialCount: number;
  netByMode: Array<{ mode: string; amount: number }>;
}

export function computeGarageRevenue(
  garageId: string,
  invoices: Invoice[],
  payments: PaymentRecord[],
  period: RevenuePeriod,
  monthLabelFilter?: string
): GarageRevenueSummary {
  // FR-DASH-02: Cancelled invoices are always excluded
  const issuedInvoices = invoices.filter(
    (i) => i.garageId === garageId && i.status === 'Issued'
  );
  const issuedIds = new Set(issuedInvoices.map((i) => i.id));

  // Only payments tied to active (non-cancelled) Issued invoices count toward garage revenue
  const validGaragePayments = payments.filter(
    (p) => p.garageId === garageId && issuedIds.has(p.invoiceId)
  );

  const matchFilter = (ts: string) =>
    monthLabelFilter && monthLabelFilter !== 'All Time'
      ? ts.includes(monthLabelFilter)
      : isInRevenuePeriod(ts, period);

  const periodInvoices = issuedInvoices.filter((i) => matchFilter(i.issuedAt));
  const periodPayments = validGaragePayments.filter((p) => matchFilter(p.date));

  const invoicedTotal = roundInr(
    periodInvoices.reduce((sum, inv) => sum + inv.grandTotal, 0)
  );
  const collectedTotal = roundInr(
    Math.max(0, periodPayments.reduce((sum, p) => sum + p.amount, 0))
  );

  // Pending dues always reconcile strictly against sum of unpaid/partially paid Issued invoices
  const paidByInvoice = new Map<string, number>();
  validGaragePayments.forEach((p) => {
    paidByInvoice.set(p.invoiceId, (paidByInvoice.get(p.invoiceId) || 0) + p.amount);
  });

  let pendingDuesTotal = 0;
  let unpaidOrPartialCount = 0;
  issuedInvoices.forEach((inv) => {
    const paid = roundInr(paidByInvoice.get(inv.id) || 0);
    const due = roundInr(Math.max(0, inv.grandTotal - paid));
    if (due > 0.009) {
      pendingDuesTotal = roundInr(pendingDuesTotal + due);
      unpaidOrPartialCount += 1;
    }
  });

  const modes = ['UPI', 'Cash', 'Card Terminal', 'Bank Transfer', 'Online'];
  const netByMode = modes.map((mode) => ({
    mode,
    amount: roundInr(
      periodPayments
        .filter((p) => p.mode === mode)
        .reduce((sum, p) => sum + p.amount, 0)
    ),
  }));

  return {
    issuedInvoices,
    periodInvoices,
    periodPayments,
    invoicedTotal,
    collectedTotal,
    pendingDuesTotal,
    unpaidOrPartialCount,
    netByMode,
  };
}
