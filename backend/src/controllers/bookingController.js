import { asyncHandler } from '../utils/asyncHandler.js';
import { bookingService } from '../services/bookingService.js';

export const bookingController = {
  getSlots: asyncHandler(async (req, res) => {
    const data = await bookingService.getAvailableSlots(
      req.tenantContext.repo,
      req.tenantContext.garage,
      { date: req.query.date }
    );
    res.status(200).json({ success: true, data });
  }),

  list: asyncHandler(async (req, res) => {
    const data = await bookingService.listBookings(req.tenantContext.repo, req.user);
    res.status(200).json({ success: true, data });
  }),

  listMineAcrossGarages: asyncHandler(async (req, res) => {
    const data = await bookingService.listMyBookingsAcrossGarages(req.user);
    res.status(200).json({ success: true, data });
  }),

  create: asyncHandler(async (req, res) => {
    const idempotencyKey = req.headers['idempotency-key']
      ? String(req.headers['idempotency-key']).trim()
      : undefined;
    const result = await bookingService.createBooking(
      req.tenantContext.repo,
      req.tenantContext.garage,
      req.user,
      req.validatedBody,
      idempotencyKey
    );
    res.status(result.idempotent ? 200 : 201).json({
      success: true,
      data: result.booking,
      idempotent: result.idempotent,
    });
  }),

  reschedule: asyncHandler(async (req, res) => {
    const data = await bookingService.rescheduleBooking(
      req.tenantContext.repo,
      req.tenantContext.garage,
      req.user,
      req.params.bookingId,
      req.validatedBody
    );
    res.status(200).json({ success: true, data });
  }),

  cancel: asyncHandler(async (req, res) => {
    const data = await bookingService.cancelBooking(
      req.tenantContext.repo,
      req.user,
      req.params.bookingId,
      req.body || {}
    );
    res.status(200).json({ success: true, data });
  }),

  markNoShow: asyncHandler(async (req, res) => {
    const data = await bookingService.markNoShow(
      req.tenantContext.repo,
      req.user,
      req.params.bookingId,
      req.body || {}
    );
    res.status(200).json({ success: true, data });
  }),
};
