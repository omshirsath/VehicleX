import crypto from 'node:crypto';
import { platformRepository } from '../repositories/platformRepository.js';
import { ROLES } from '../constants/roles.js';
import { BusinessRuleError, ForbiddenError, NotFoundError, ValidationError } from '../utils/AppError.js';
import { formatIstDateTime } from '../utils/date.js';
import { calculateInvoiceTotals, roundInr } from '../utils/money.js';
import { renderInvoicePdfBuffer } from '../utils/pdfInvoice.js';
import { auditService } from './auditService.js';
import { notificationService } from './notificationService.js';

function assertInvoiceAccess(invoice, actor) {
  if (actor.role === ROLES.ADMIN) return;
  if (actor.role === ROLES.CUSTOMER) {
    if (invoice.customerId !== actor.customerId) {
      throw new ForbiddenError('Customers can only access their own invoices');
    }
    return;
  }
  throw new ForbiddenError('Access denied');
}

export const billingService = {
  async listInvoices(repo, actor) {
    const all = await repo.invoices.find({}, { sortField: 'createdAtMs', sortDir: -1 });
    if (actor.role === ROLES.CUSTOMER) {
      return all.filter((inv) => inv.customerId === actor.customerId);
    }
    return all;
  },

  async getInvoiceById(repo, actor, invoiceId) {
    const invoice = await repo.invoices.findById(invoiceId);
    if (!invoice) throw new NotFoundError('Invoice not found');
    assertInvoiceAccess(invoice, actor);
    return invoice;
  },

  async generateInvoice(repo, garage, actor, { jobId, discountAmount = 0, discountReason = '' }) {
    const job = await repo.jobs.findById(jobId);
    if (!job) throw new NotFoundError('Job card not found');
    if (job.status === 'Cancelled') {
      throw new BusinessRuleError('Cannot generate an invoice for a cancelled job');
    }

    // Idempotent per jobId for non-cancelled Issued invoice (FR-BILL-02)
    const existingIssued = await repo.invoices.findOne({ jobId, status: 'Issued' });
    if (existingIssued) {
      return { invoice: existingIssued, idempotent: true };
    }

    const lines = job.lines || [];
    if (lines.length === 0) {
      throw new BusinessRuleError('Job must have at least one billable line item before invoicing (FR-BILL-01)');
    }

    const hasPendingEstimate = (job.estimates || []).some((e) => e.status === 'Sent');
    if (hasPendingEstimate) {
      throw new BusinessRuleError('Resolve pending customer estimate before generating invoice');
    }

    const preDiscount = calculateInvoiceTotals(lines, 0);
    const cleanDiscount = roundInr(discountAmount || 0);
    if (cleanDiscount < 0) {
      throw new ValidationError('discountAmount must be >= 0');
    }
    if (cleanDiscount > 0 && !String(discountReason || '').trim()) {
      throw new ValidationError('Discount reason is mandatory (FR-BILL-03)');
    }
    if (cleanDiscount > preDiscount.subtotal) {
      throw new BusinessRuleError(
        `Discount (₹${cleanDiscount}) cannot exceed pre-tax subtotal (₹${preDiscount.subtotal}) (FR-BILL-03)`
      );
    }

    const totals = calculateInvoiceTotals(lines, cleanDiscount);
    const seq = await repo.nextInvoiceSequence();
    const prefix = garage.invoicePrefix || 'INV-2026-';
    const invoiceNumber = `${prefix}${String(seq).padStart(4, '0')}`;

    const invoice = await repo.invoices.insert({
      id: `inv-${crypto.randomUUID().slice(0, 8)}`,
      invoiceNumber,
      garageId: repo.garageId,
      jobId: job.id,
      jobNumber: job.jobNumber,
      customerId: job.customerId,
      vehicleId: job.vehicleId,
      linesSnapshot: lines.map((l) => ({ ...l })),
      subtotal: totals.subtotal,
      taxTotal: totals.taxTotal,
      discountAmount: totals.discountAmount,
      discountReason: cleanDiscount > 0 ? String(discountReason).trim() : undefined,
      grandTotal: totals.grandTotal,
      status: 'Issued',
      paymentStatus: totals.grandTotal === 0 ? 'Paid' : 'Unpaid',
      issuedAt: formatIstDateTime(),
      issuedBy: actor.name,
      createdAtMs: Date.now(),
    });

    if (cleanDiscount > 0) {
      await auditService.recordGarageAudit(repo, {
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'Discount applied to invoice',
        entityType: 'Invoice',
        entityId: invoiceNumber,
        details: `Applied ₹${cleanDiscount.toFixed(2)} discount on ${invoiceNumber}`,
        reason: String(discountReason).trim(),
      });
    }

    await auditService.recordGarageAudit(repo, {
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'Invoice issued',
      entityType: 'Invoice',
      entityId: invoiceNumber,
      details: `Issued ${invoiceNumber} for ${job.jobNumber} (Grand Total ₹${totals.grandTotal.toFixed(2)})`,
    });

    const custUser = await platformRepository.users.findOne({ customerId: job.customerId });
    if (custUser) {
      await notificationService.enqueue(repo, {
        recipientUserId: custUser.id,
        title: `Invoice ${invoiceNumber} issued (${job.jobNumber})`,
        body: `Total ₹${totals.grandTotal.toFixed(2)}. View or download A4 PDF from Live Tracking / Invoices.`,
        channel: 'email',
      });
    }

    return { invoice, idempotent: false };
  },

  async cancelInvoice(repo, actor, invoiceId, { reason }) {
    if (!reason || !String(reason).trim()) {
      throw new ValidationError('Cancellation reason is mandatory (FR-BILL-07)');
    }
    const invoice = await repo.invoices.findById(invoiceId);
    if (!invoice) throw new NotFoundError('Invoice not found');
    if (invoice.status === 'Cancelled') {
      throw new BusinessRuleError('Invoice is already cancelled');
    }

    const creditNoteRef = `CN-${invoice.invoiceNumber}`;
    const updated = await repo.invoices.updateById(invoiceId, {
      status: 'Cancelled',
      cancelReason: String(reason).trim(),
      creditNoteRef,
    });

    await auditService.recordGarageAudit(repo, {
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'Invoice cancelled',
      entityType: 'Invoice',
      entityId: invoice.invoiceNumber,
      details: `Cancelled ${invoice.invoiceNumber} with credit note ${creditNoteRef}`,
      reason: String(reason).trim(),
    });

    return updated;
  },

  async getInvoicePdf(repo, garage, actor, invoiceId) {
    const invoice = await this.getInvoiceById(repo, actor, invoiceId);
    const [customer, vehicle, job] = await Promise.all([
      platformRepository.customers.findById(invoice.customerId),
      platformRepository.vehicles.findById(invoice.vehicleId),
      repo.jobs.findById(invoice.jobId),
    ]);
    const buffer = renderInvoicePdfBuffer({ invoice, garage, customer, vehicle, job });
    return {
      buffer,
      filename: `${invoice.invoiceNumber}.pdf`,
    };
  },
};
