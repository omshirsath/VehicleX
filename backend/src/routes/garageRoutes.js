import { Router } from 'express';
import { PERMISSIONS } from '../constants/roles.js';
import { authorize } from '../middlewares/authorize.js';
import { requireWritableSubscription } from '../middlewares/tenantContext.js';
import { validateBody } from '../middlewares/validate.js';
import {
  validateCheckIn,
  validateCreateBooking,
  validateCreateEstimate,
  validateCreateInvoice,
  validateCreatePart,
  validateCreateService,
  validateGarageSettings,
  validateInviteStaff,
  validateJobLine,
  validateJobStatusUpdate,
  validatePartMovement,
  validateReasonRequired,
  validateRecordPayment,
  validateRescheduleBooking,
  validateUpdateService,
  validateWalkInCustomer,
} from '../validators/schemas.js';
import { garageController } from '../controllers/garageController.js';
import { customerController } from '../controllers/customerController.js';
import { serviceController } from '../controllers/serviceController.js';
import { bookingController } from '../controllers/bookingController.js';
import { jobController } from '../controllers/jobController.js';
import { partController } from '../controllers/partController.js';
import { billingController } from '../controllers/billingController.js';
import { reportingController } from '../controllers/reportingController.js';
import { chatController } from '../controllers/chatController.js';

const router = Router({ mergeParams: true });

// Garage Settings & Staff
router.get('/', authorize(PERMISSIONS.GARAGE_READ), garageController.getGarage);
router.patch(
  '/settings',
  requireWritableSubscription,
  authorize(PERMISSIONS.GARAGE_SETTINGS_MANAGE),
  validateBody(validateGarageSettings),
  garageController.updateSettings
);
router.get('/staff', authorize(PERMISSIONS.STAFF_MANAGE), garageController.listStaff);
router.post(
  '/staff',
  requireWritableSubscription,
  authorize(PERMISSIONS.STAFF_MANAGE),
  validateBody(validateInviteStaff),
  garageController.inviteStaff
);
router.patch(
  '/staff/:userId/status',
  requireWritableSubscription,
  authorize(PERMISSIONS.STAFF_MANAGE),
  garageController.toggleStaffStatus
);

// Garage Customers
router.get('/customers', authorize(PERMISSIONS.CUSTOMER_GARAGE_READ), customerController.searchGarageCustomers);
router.post(
  '/customers',
  requireWritableSubscription,
  authorize(PERMISSIONS.CUSTOMER_GARAGE_WRITE),
  validateBody(validateWalkInCustomer),
  customerController.createWalkIn
);
router.patch(
  '/customers/:customerId',
  requireWritableSubscription,
  authorize(PERMISSIONS.CUSTOMER_GARAGE_WRITE),
  customerController.updateGarageCustomer
);

// Service Catalogue
router.get('/services', authorize(PERMISSIONS.SERVICE_READ), serviceController.list);
router.post(
  '/services',
  requireWritableSubscription,
  authorize(PERMISSIONS.SERVICE_MANAGE),
  validateBody(validateCreateService),
  serviceController.create
);
router.patch(
  '/services/:serviceId',
  requireWritableSubscription,
  authorize(PERMISSIONS.SERVICE_MANAGE),
  validateBody(validateUpdateService),
  serviceController.update
);

// Bookings & Slots
router.get('/bookings/slots', authorize(PERMISSIONS.BOOKING_READ), bookingController.getSlots);
router.get('/bookings', authorize(PERMISSIONS.BOOKING_READ), bookingController.list);
router.post(
  '/bookings',
  requireWritableSubscription,
  authorize(PERMISSIONS.BOOKING_CREATE),
  validateBody(validateCreateBooking),
  bookingController.create
);
router.patch(
  '/bookings/:bookingId/reschedule',
  requireWritableSubscription,
  authorize(PERMISSIONS.BOOKING_RESCHEDULE),
  validateBody(validateRescheduleBooking),
  bookingController.reschedule
);
router.post(
  '/bookings/:bookingId/cancel',
  requireWritableSubscription,
  authorize(PERMISSIONS.BOOKING_CANCEL),
  validateBody(validateReasonRequired),
  bookingController.cancel
);
router.post(
  '/bookings/:bookingId/no-show',
  requireWritableSubscription,
  authorize(PERMISSIONS.BOOKING_NO_SHOW),
  bookingController.markNoShow
);

// Job Cards, Estimates & Live Tracking
router.get('/jobs', authorize(PERMISSIONS.JOB_READ), jobController.list);
router.post(
  '/jobs/check-in',
  requireWritableSubscription,
  authorize(PERMISSIONS.JOB_CHECKIN),
  validateBody(validateCheckIn),
  jobController.checkIn
);
router.get('/jobs/:jobId', authorize(PERMISSIONS.JOB_READ), jobController.getById);
router.patch(
  '/jobs/:jobId/assign',
  requireWritableSubscription,
  authorize(PERMISSIONS.JOB_ASSIGN),
  jobController.assignMechanic
);
router.patch(
  '/jobs/:jobId/status',
  requireWritableSubscription,
  authorize(PERMISSIONS.JOB_UPDATE_WORK, PERMISSIONS.JOB_DELIVER),
  validateBody(validateJobStatusUpdate),
  jobController.transitionStatus
);
router.patch(
  '/jobs/:jobId/notes',
  requireWritableSubscription,
  authorize(PERMISSIONS.JOB_UPDATE_WORK),
  jobController.updateNotes
);
router.post(
  '/jobs/:jobId/lines',
  requireWritableSubscription,
  authorize(PERMISSIONS.JOB_UPDATE_WORK),
  validateBody(validateJobLine),
  jobController.addLine
);
router.delete(
  '/jobs/:jobId/lines/:lineId',
  requireWritableSubscription,
  authorize(PERMISSIONS.JOB_UPDATE_WORK),
  jobController.removeLine
);
router.post(
  '/jobs/:jobId/estimates',
  requireWritableSubscription,
  authorize(PERMISSIONS.ESTIMATE_REQUEST),
  validateBody(validateCreateEstimate),
  jobController.createEstimate
);
router.post(
  '/jobs/:jobId/estimates/:estimateId/decision',
  requireWritableSubscription,
  authorize(PERMISSIONS.ESTIMATE_DECIDE_CUSTOMER, PERMISSIONS.ESTIMATE_DECIDE_ON_BEHALF),
  jobController.decideEstimate
);
router.post(
  '/jobs/:jobId/hold',
  requireWritableSubscription,
  authorize(PERMISSIONS.JOB_HOLD_CANCEL),
  validateBody(validateReasonRequired),
  jobController.hold
);
router.post(
  '/jobs/:jobId/cancel',
  requireWritableSubscription,
  authorize(PERMISSIONS.JOB_HOLD_CANCEL),
  validateBody(validateReasonRequired),
  jobController.cancel
);

// Spare Parts & Inventory
router.get('/parts', authorize(PERMISSIONS.PART_READ), partController.list);
router.post(
  '/parts',
  requireWritableSubscription,
  authorize(PERMISSIONS.PART_MANAGE),
  validateBody(validateCreatePart),
  partController.create
);
router.post(
  '/parts/:partId/movements',
  requireWritableSubscription,
  authorize(PERMISSIONS.PART_MANAGE),
  validateBody(validatePartMovement),
  partController.recordMovement
);
router.get('/parts/:partId/movements', authorize(PERMISSIONS.PART_LEDGER_READ), partController.getMovements);

// Billing, Invoices & Payments
router.get('/invoices', authorize(PERMISSIONS.INVOICE_READ), billingController.listInvoices);
router.post(
  '/invoices',
  requireWritableSubscription,
  authorize(PERMISSIONS.INVOICE_CREATE),
  validateBody(validateCreateInvoice),
  billingController.createInvoice
);
router.get('/invoices/:invoiceId', authorize(PERMISSIONS.INVOICE_READ), billingController.getInvoice);
router.get('/invoices/:invoiceId/pdf', authorize(PERMISSIONS.INVOICE_READ), billingController.downloadInvoicePdf);
router.post(
  '/invoices/:invoiceId/cancel',
  requireWritableSubscription,
  authorize(PERMISSIONS.INVOICE_CANCEL),
  validateBody(validateReasonRequired),
  billingController.cancelInvoice
);
router.get('/payments', authorize(PERMISSIONS.PAYMENT_READ), billingController.listPayments);
router.post(
  '/payments',
  requireWritableSubscription,
  authorize(PERMISSIONS.PAYMENT_RECORD),
  validateBody(validateRecordPayment),
  billingController.recordPayment
);
router.post(
  '/payments/:paymentId/reverse',
  requireWritableSubscription,
  authorize(PERMISSIONS.PAYMENT_REVERSE),
  validateBody(validateReasonRequired),
  billingController.reversePayment
);

// Dashboard, Reports, Audit & Chat
router.get('/dashboard', authorize(PERMISSIONS.DASHBOARD_READ), reportingController.getDashboard);
router.get('/reports/monthly', authorize(PERMISSIONS.REPORT_READ), reportingController.getMonthlyReport);
router.get('/audit-logs', authorize(PERMISSIONS.GARAGE_AUDIT_READ), reportingController.getGarageAuditLogs);
router.post(
  '/chat',
  requireWritableSubscription,
  authorize(PERMISSIONS.CHAT_USE),
  chatController.sendMessage
);
router.post(
  '/chat/handover',
  requireWritableSubscription,
  authorize(PERMISSIONS.CHAT_USE),
  chatController.requestHandover
);

export default router;
