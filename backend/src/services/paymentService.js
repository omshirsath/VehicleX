import crypto from 'node:crypto';
import { ROLES } from '../constants/roles.js';
import { cacheStore } from '../integrations/redisAdapter.js';
import { BusinessRuleError, ConflictError, NotFoundError, ValidationError } from '../utils/AppError.js';
import { daysBetweenDisplayDates, formatIstDateTime } from '../utils/date.js';
import { roundInr } from '../utils/money.js';
import { auditService } from './auditService.js';

function resolvePaymentStatus(grandTotal, netPaid) {
  const paid = roundInr(netPaid);
  if (paid <= 0) return 'Unpaid';
  if (paid + 0.009 >= Number(grandTotal)) return 'Paid';
  return 'Partially Paid';
}

export const paymentService = {
  async listPayments(repo, actor, { ageing = false } = {}) {
    const payments = await repo.payments.find({}, { sortField: 'createdAtMs', sortDir: -1 });
    if (actor.role === ROLES.CUSTOMER) {
      const ownInvoices = await repo.invoices.find({ customerId: actor.customerId });
      const ownIds = new Set(ownInvoices.map((i) => i.id));
      return { payments: payments.filter((p) => ownIds.has(p.invoiceId)) };
    }

    if (!ageing) {
      return { payments };
    }

    // Receivables ageing summary strictly reconciled against unpaid Issued invoices (FR-PAY-03)
    const issuedInvoices = await repo.invoices.find({ status: 'Issued' });
    const paidByInvoice = new Map();
    for (const p of payments) {
      paidByInvoice.set(p.invoiceId, roundInr((paidByInvoice.get(p.invoiceId) || 0) + p.amount));
    }

    const buckets = {
      '0-7': { count: 0, amount: 0 },
      '8-30': { count: 0, amount: 0 },
      '30+': { count: 0, amount: 0 },
    };
    const unpaidInvoices = [];
    let totalPendingDues = 0;

    for (const inv of issuedInvoices) {
      const paid = roundInr(paidByInvoice.get(inv.id) || 0);
      const due = roundInr(Math.max(0, inv.grandTotal - paid));
      if (due <= 0.009) continue;

      const ageDays = daysBetweenDisplayDates(inv.issuedAt);
      const bucket = ageDays <= 7 ? '0-7' : ageDays <= 30 ? '8-30' : '30+';
      buckets[bucket].count += 1;
      buckets[bucket].amount = roundInr(buckets[bucket].amount + due);
      totalPendingDues = roundInr(totalPendingDues + due);
      unpaidInvoices.push({
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        customerId: inv.customerId,
        issuedAt: inv.issuedAt,
        grandTotal: inv.grandTotal,
        paid,
        balanceDue: due,
        ageDays,
        bucket,
      });
    }

    return {
      payments,
      ageing: {
        buckets,
        totalPendingDues,
        unpaidInvoices,
      },
    };
  },

  async recordPayment(repo, actor, { invoiceId, amount, mode, reference }, idempotencyKey, { confirmDuplicate = false } = {}) {
    const idemScopedKey = idempotencyKey ? `payment:${repo.garageId}:${idempotencyKey}` : null;
    if (idemScopedKey) {
      const cached = await cacheStore.getIdempotency(idemScopedKey);
      if (cached) return { ...cached, idempotentReplay: true };
    }

    const invoice = await repo.invoices.findById(invoiceId);
    if (!invoice) throw new NotFoundError('Invoice not found');
    if (invoice.status === 'Cancelled') {
      throw new BusinessRuleError('Cannot record payment against a cancelled invoice');
    }

    const existingPayments = await repo.payments.find({ invoiceId });
    const paidBefore = roundInr(existingPayments.reduce((sum, p) => sum + Number(p.amount), 0));
    const outstanding = roundInr(Math.max(0, Number(invoice.grandTotal) - paidBefore));

    if (outstanding <= 0.009) {
      throw new BusinessRuleError(`Invoice ${invoice.invoiceNumber} is already fully Paid`);
    }

    const cleanAmount = roundInr(amount);
    if (cleanAmount > outstanding + 0.01) {
      throw new BusinessRuleError(
        `Payment (₹${cleanAmount.toFixed(2)}) exceeds remaining balance (₹${outstanding.toFixed(2)}) (FR-PAY-02)`
      );
    }

    // 10-second duplicate payment submission guard (FR-PAY-06)
    const dupKey = `${repo.garageId}:${invoiceId}:${cleanAmount}:${mode}`;
    if (!confirmDuplicate && (await cacheStore.hasRecentDuplicate(dupKey))) {
      throw new ConflictError(
        'Duplicate payment detected within 10 seconds for the same invoice and amount. Pass confirmDuplicate=true to proceed.'
      );
    }
    await cacheStore.markRecentDuplicate(dupKey, 10_000);

    const payment = await repo.payments.insert({
      id: `pay-${crypto.randomUUID().slice(0, 8)}`,
      garageId: repo.garageId,
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      amount: cleanAmount,
      mode,
      reference,
      date: formatIstDateTime(),
      recordedBy: actor.name,
      reversed: false,
      createdAtMs: Date.now(),
    });

    const netPaid = roundInr(paidBefore + cleanAmount);
    const paymentStatus = resolvePaymentStatus(invoice.grandTotal, netPaid);
    const updatedInvoice = await repo.invoices.updateById(invoice.id, { paymentStatus });

    await auditService.recordGarageAudit(repo, {
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'Payment recorded',
      entityType: 'PaymentRecord',
      entityId: payment.id,
      details: `Recorded ₹${cleanAmount.toFixed(2)} via ${mode} (${reference}) against ${invoice.invoiceNumber}`,
    });

    const result = {
      payment,
      invoice: updatedInvoice,
      balanceRemaining: roundInr(Math.max(0, Number(invoice.grandTotal) - netPaid)),
    };
    if (idemScopedKey) {
      await cacheStore.setIdempotency(idemScopedKey, result, 86400);
    }
    return result;
  },

  async reversePayment(repo, actor, paymentId, { reason }) {
    if (!reason || !String(reason).trim()) {
      throw new ValidationError('Reversal reason is mandatory (FR-PAY-05)');
    }

    const original = await repo.payments.findById(paymentId);
    if (!original) throw new NotFoundError('Payment record not found');
    if (original.amount < 0 || original.compensatingForId) {
      throw new BusinessRuleError('Cannot reverse a compensating reversal entry');
    }
    if (original.reversed) {
      throw new BusinessRuleError('Payment has already been reversed');
    }

    const invoice = await repo.invoices.findById(original.invoiceId);
    if (!invoice) throw new NotFoundError('Associated invoice not found');

    await repo.payments.updateById(original.id, { reversed: true });

    const reversal = await repo.payments.insert({
      id: `pay-rev-${crypto.randomUUID().slice(0, 8)}`,
      garageId: repo.garageId,
      invoiceId: original.invoiceId,
      invoiceNumber: original.invoiceNumber,
      amount: roundInr(-Math.abs(original.amount)),
      mode: original.mode,
      reference: `REV-${original.reference}`,
      date: formatIstDateTime(),
      recordedBy: actor.name,
      reversed: false,
      reversalReason: String(reason).trim(),
      compensatingForId: original.id,
      createdAtMs: Date.now(),
    });

    const allPaymentsForInvoice = await repo.payments.find({ invoiceId: invoice.id });
    const netPaid = roundInr(allPaymentsForInvoice.reduce((sum, p) => sum + Number(p.amount), 0));
    const paymentStatus = resolvePaymentStatus(invoice.grandTotal, netPaid);
    const updatedInvoice = await repo.invoices.updateById(invoice.id, { paymentStatus });

    await auditService.recordGarageAudit(repo, {
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'Payment reversed',
      entityType: 'PaymentRecord',
      entityId: original.id,
      details: `Reversed ₹${original.amount.toFixed(2)} on ${original.invoiceNumber} via compensating entry ${reversal.id}`,
      reason: String(reason).trim(),
    });

    return {
      originalPaymentId: original.id,
      reversalPayment: reversal,
      invoice: updatedInvoice,
      netPaid,
    };
  },
};
