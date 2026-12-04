import { asyncHandler } from '../utils/asyncHandler.js';
import { billingService } from '../services/billingService.js';
import { paymentService } from '../services/paymentService.js';

export const billingController = {
  listInvoices: asyncHandler(async (req, res) => {
    const data = await billingService.listInvoices(req.tenantContext.repo, req.user);
    res.status(200).json({ success: true, data });
  }),

  createInvoice: asyncHandler(async (req, res) => {
    const result = await billingService.generateInvoice(
      req.tenantContext.repo,
      req.tenantContext.garage,
      req.user,
      req.validatedBody
    );
    res.status(result.idempotent ? 200 : 201).json({
      success: true,
      data: result.invoice,
      idempotent: result.idempotent,
    });
  }),

  getInvoice: asyncHandler(async (req, res) => {
    const data = await billingService.getInvoiceById(
      req.tenantContext.repo,
      req.user,
      req.params.invoiceId
    );
    res.status(200).json({ success: true, data });
  }),

  downloadInvoicePdf: asyncHandler(async (req, res) => {
    const { buffer, filename } = await billingService.getInvoicePdf(
      req.tenantContext.repo,
      req.tenantContext.garage,
      req.user,
      req.params.invoiceId
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    res.status(200).send(buffer);
  }),

  cancelInvoice: asyncHandler(async (req, res) => {
    const data = await billingService.cancelInvoice(
      req.tenantContext.repo,
      req.user,
      req.params.invoiceId,
      req.body || {}
    );
    res.status(200).json({ success: true, data });
  }),

  listPayments: asyncHandler(async (req, res) => {
    const data = await paymentService.listPayments(req.tenantContext.repo, req.user, {
      ageing: req.query.ageing === 'true',
    });
    res.status(200).json({ success: true, data });
  }),

  recordPayment: asyncHandler(async (req, res) => {
    const idempotencyKey = req.headers['idempotency-key']
      ? String(req.headers['idempotency-key']).trim()
      : undefined;
    const data = await paymentService.recordPayment(
      req.tenantContext.repo,
      req.user,
      req.validatedBody,
      idempotencyKey,
      { confirmDuplicate: Boolean(req.body?.confirmDuplicate) }
    );
    res.status(data.idempotentReplay ? 200 : 201).json({ success: true, data });
  }),

  reversePayment: asyncHandler(async (req, res) => {
    const data = await paymentService.reversePayment(
      req.tenantContext.repo,
      req.user,
      req.params.paymentId,
      req.body || {}
    );
    res.status(201).json({ success: true, data });
  }),
};
