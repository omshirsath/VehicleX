import mongoose from 'mongoose';

const baseOpts = { _id: false, timestamps: false, versionKey: false };

export const ServiceTypeSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    garageId: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    vehicleType: { type: String, enum: ['car', 'bike', 'both'], required: true },
    description: { type: String, default: '' },
    basePrice: { type: Number, required: true, min: 0 },
    durationMins: { type: Number, required: true, min: 1 },
    intervalDays: { type: Number, default: 180, min: 0 },
    intervalKm: { type: Number, default: 10000, min: 0 },
    taxRate: { type: Number, default: 18, min: 0, max: 100 },
    active: { type: Boolean, default: true },
  },
  { ...baseOpts, collection: 'services' }
);
ServiceTypeSchema.index({ garageId: 1, name: 1, vehicleType: 1 }, { unique: true });

export const BookingSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    garageId: { type: String, required: true },
    bookingCode: { type: String, required: true },
    customerId: { type: String, required: true },
    vehicleId: { type: String, required: true },
    serviceIds: { type: [String], required: true },
    date: { type: String, required: true },
    slotTime: { type: String, required: true },
    notes: { type: String, default: '' },
    source: { type: String, enum: ['Customer', 'Admin'], required: true },
    status: {
      type: String,
      enum: ['Confirmed', 'Checked-in', 'Completed', 'Cancelled', 'No-show'],
      default: 'Confirmed',
    },
    cancelReason: { type: String },
    idempotencyKey: { type: String },
    createdAt: { type: String, required: true },
    createdAtMs: { type: Number, default: Date.now },
  },
  { ...baseOpts, collection: 'bookings' }
);
BookingSchema.index({ garageId: 1, date: 1, slotTime: 1, status: 1 });
BookingSchema.index({ garageId: 1, bookingCode: 1 }, { unique: true });
BookingSchema.index({ garageId: 1, idempotencyKey: 1 }, { unique: true, sparse: true });

export const SlotCounterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    garageId: { type: String, required: true },
    date: { type: String, required: true },
    slotTime: { type: String, required: true },
    bookedCount: { type: Number, default: 0, min: 0 },
  },
  { ...baseOpts, collection: 'slot_counters' }
);
SlotCounterSchema.index({ garageId: 1, date: 1, slotTime: 1 }, { unique: true });

export const JobCardSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    garageId: { type: String, required: true },
    jobNumber: { type: String, required: true },
    bookingId: { type: String },
    customerId: { type: String, required: true },
    vehicleId: { type: String, required: true },
    mechanicId: { type: String },
    odometer: { type: Number, required: true, min: 0 },
    fuelLevel: { type: String, enum: ['Empty', '1/4', '1/2', '3/4', 'Full'], default: '1/2' },
    customerIssues: { type: String, default: '' },
    damageNotes: { type: String, default: '' },
    expectedDelivery: { type: String, default: '' },
    status: { type: String, required: true },
    onHold: { type: Boolean, default: false },
    holdReason: { type: String },
    cancelReason: { type: String },
    lines: { type: [mongoose.Schema.Types.Mixed], default: [] },
    estimates: { type: [mongoose.Schema.Types.Mixed], default: [] },
    statusHistory: { type: [mongoose.Schema.Types.Mixed], default: [] },
    mechanicNotes: { type: String, default: '' },
    version: { type: Number, default: 1 },
    createdAt: { type: String, required: true },
    createdAtMs: { type: Number, default: Date.now },
    deliveredAt: { type: String },
  },
  { ...baseOpts, collection: 'jobs' }
);
JobCardSchema.index({ garageId: 1, status: 1, createdAtMs: -1 });
JobCardSchema.index({ garageId: 1, mechanicId: 1, status: 1 });
JobCardSchema.index({ garageId: 1, jobNumber: 1 }, { unique: true });

export const PartItemSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    garageId: { type: String, required: true },
    sku: { type: String, required: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    compatibleType: { type: String, enum: ['car', 'bike', 'both'], default: 'both' },
    unit: { type: String, default: 'Piece' },
    purchasePrice: { type: Number, required: true, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0 },
    stock: { type: Number, required: true, default: 0 },
    reorderLevel: { type: Number, required: true, default: 2, min: 0 },
    active: { type: Boolean, default: true },
  },
  { ...baseOpts, collection: 'parts' }
);
PartItemSchema.index({ garageId: 1, sku: 1 }, { unique: true });
PartItemSchema.index({ garageId: 1, name: 1 });

export const StockMovementSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    garageId: { type: String, required: true },
    partId: { type: String, required: true },
    type: { type: String, enum: ['receipt', 'job_use', 'return', 'correction'], required: true },
    qtyDelta: { type: Number, required: true },
    balanceAfter: { type: Number, required: true },
    reason: { type: String, required: true },
    jobNumber: { type: String },
    actorName: { type: String, required: true },
    timestamp: { type: String, required: true },
    createdAtMs: { type: Number, default: Date.now },
  },
  { ...baseOpts, collection: 'stock_movements' }
);
StockMovementSchema.index({ garageId: 1, partId: 1, createdAtMs: -1 });

export const InvoiceSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    garageId: { type: String, required: true },
    invoiceNumber: { type: String, required: true },
    jobId: { type: String, required: true },
    jobNumber: { type: String, required: true },
    customerId: { type: String, required: true },
    vehicleId: { type: String, required: true },
    linesSnapshot: { type: [mongoose.Schema.Types.Mixed], default: [] },
    subtotal: { type: Number, required: true },
    taxTotal: { type: Number, required: true },
    discountAmount: { type: Number, default: 0 },
    discountReason: { type: String },
    grandTotal: { type: Number, required: true },
    status: { type: String, enum: ['Issued', 'Cancelled'], default: 'Issued' },
    paymentStatus: { type: String, enum: ['Unpaid', 'Partially Paid', 'Paid'], default: 'Unpaid' },
    issuedAt: { type: String, required: true },
    issuedBy: { type: String, required: true },
    cancelReason: { type: String },
    creditNoteRef: { type: String },
    createdAtMs: { type: Number, default: Date.now },
  },
  { ...baseOpts, collection: 'invoices' }
);
InvoiceSchema.index({ garageId: 1, invoiceNumber: 1 }, { unique: true });
InvoiceSchema.index({ garageId: 1, jobId: 1, status: 1 });

export const InvoiceCounterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    garageId: { type: String, required: true, unique: true },
    seq: { type: Number, default: 0 },
  },
  { ...baseOpts, collection: 'invoice_counters' }
);

export const SequenceCounterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    garageId: { type: String, required: true },
    name: { type: String, required: true },
    seq: { type: Number, default: 0 },
  },
  { ...baseOpts, collection: 'sequence_counters' }
);
SequenceCounterSchema.index({ garageId: 1, name: 1 }, { unique: true });

export const PaymentRecordSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    garageId: { type: String, required: true },
    invoiceId: { type: String, required: true },
    invoiceNumber: { type: String, required: true },
    amount: { type: Number, required: true },
    mode: { type: String, enum: ['Cash', 'UPI', 'Card Terminal', 'Bank Transfer', 'Online'], required: true },
    reference: { type: String, required: true },
    date: { type: String, required: true },
    recordedBy: { type: String, required: true },
    reversed: { type: Boolean, default: false },
    reversalReason: { type: String },
    compensatingForId: { type: String },
    idempotencyKey: { type: String },
    createdAtMs: { type: Number, default: Date.now },
  },
  { ...baseOpts, collection: 'payments' }
);
PaymentRecordSchema.index({ garageId: 1, invoiceId: 1 });
PaymentRecordSchema.index({ garageId: 1, createdAtMs: -1 });
PaymentRecordSchema.index({ garageId: 1, idempotencyKey: 1 }, { unique: true, sparse: true });

export const NotificationSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    garageId: { type: String, required: true },
    recipientUserId: { type: String, required: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    channel: { type: String, enum: ['in-app', 'email'], default: 'in-app' },
    deliveryStatus: { type: String, enum: ['Queued', 'Sent', 'Failed', 'Retried'], default: 'Sent' },
    retryCount: { type: Number, default: 0 },
    read: { type: Boolean, default: false },
    createdAt: { type: String, required: true },
    createdAtMs: { type: Number, default: Date.now },
  },
  { ...baseOpts, collection: 'notifications' }
);
NotificationSchema.index({ garageId: 1, recipientUserId: 1, read: 1, createdAtMs: -1 });

export const AuditLogSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    garageId: { type: String, required: true },
    actorId: { type: String },
    actorName: { type: String, required: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true },
    entityType: { type: String, required: true },
    entityId: { type: String, required: true },
    details: { type: String, required: true },
    reason: { type: String },
    source: { type: String, default: 'API' },
    ipSummary: { type: String, default: '' },
    timestamp: { type: String, required: true },
    createdAtMs: { type: Number, default: Date.now },
  },
  { ...baseOpts, collection: 'audit_logs' }
);
AuditLogSchema.index({ garageId: 1, createdAtMs: -1 });

export const OutboxEventSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    garageId: { type: String, required: true },
    eventType: { type: String, required: true },
    payload: { type: mongoose.Schema.Types.Mixed, required: true },
    status: { type: String, enum: ['pending', 'published', 'failed'], default: 'pending' },
    attempts: { type: Number, default: 0 },
    lastError: { type: String },
    createdAt: { type: Number, default: Date.now },
  },
  { ...baseOpts, collection: 'outbox_events' }
);
OutboxEventSchema.index({ garageId: 1, status: 1, createdAt: 1 });

export const ChatConversationSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    garageId: { type: String, required: true },
    customerId: { type: String, required: true },
    messages: { type: [mongoose.Schema.Types.Mixed], default: [] },
    handoffRequested: { type: Boolean, default: false },
    expiresAt: { type: Number, required: true },
  },
  { ...baseOpts, collection: 'chat_conversations' }
);
ChatConversationSchema.index({ garageId: 1, customerId: 1 });
