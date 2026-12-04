import mongoose from 'mongoose';

const baseOpts = { _id: false, timestamps: false, versionKey: false };

export const GarageSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    contactNumber: { type: String, required: true, trim: true },
    ownerName: { type: String, required: true, trim: true },
    subscriptionPlan: { type: String, enum: ['Starter', 'Growth', 'Enterprise'], default: 'Trial' },
    subscriptionStatus: {
      type: String,
      enum: ['Trial', 'Active', 'Past Due', 'Suspended', 'Archived'],
      default: 'Trial',
    },
    workingHours: { type: String, default: '09:00 AM – 07:00 PM IST (Mon–Sat)' },
    baysCapacity: { type: Number, default: 3, min: 1 },
    holidays: { type: [String], default: [] },
    gstin: { type: String, default: '' },
    serviceTaxRate: { type: Number, default: 18, min: 0, max: 100 },
    partsTaxRate: { type: Number, default: 18, min: 0, max: 100 },
    invoicePrefix: { type: String, default: 'INV-2026-' },
    invoiceFooter: { type: String, default: '' },
    upiId: { type: String, default: '' },
    createdAt: { type: String, required: true },
    updatedAt: { type: String },
  },
  { ...baseOpts, collection: 'garages' }
);
GarageSchema.index({ name: 1, address: 1, contactNumber: 1 });

export const SubscriptionSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    garageId: { type: String, required: true, unique: true },
    plan: { type: String, enum: ['Starter', 'Growth', 'Enterprise'], required: true },
    status: { type: String, enum: ['Trial', 'Active', 'Past Due', 'Suspended', 'Archived'], required: true },
    updatedAt: { type: String, required: true },
    reason: { type: String, default: '' },
  },
  { ...baseOpts, collection: 'subscriptions' }
);

export const UserSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, unique: true },
    mobile: { type: String, required: true, trim: true },
    mobileNormalized: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['customer', 'mechanic', 'admin', 'super_admin'], required: true },
    garageId: { type: String, default: undefined },
    status: {
      type: String,
      enum: ['Pending Verification', 'Active', 'Deactivated'],
      default: 'Active',
    },
    initials: { type: String, required: true },
    customerId: { type: String, default: undefined },
    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Number, default: 0 },
    lastActivityAt: { type: Number, default: 0 },
    createdAt: { type: String, required: true },
  },
  { ...baseOpts, collection: 'users' }
);
UserSchema.index({ garageId: 1, role: 1, status: 1 });

export const RefreshTokenSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true, index: true },
    familyId: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    replacedByHash: { type: String, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { ...baseOpts, collection: 'refresh_tokens' }
);
RefreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const OtpChallengeSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true, index: true },
    purpose: { type: String, enum: ['verify', 'reset', 'invite'], default: 'verify' },
    channel: { type: String, enum: ['mobile', 'email'], default: 'mobile' },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    lockUntil: { type: Number, default: 0 },
    lastSentAt: { type: Number, default: 0 },
    expiresAt: { type: Number, required: true },
    consumedAt: { type: Number, default: null },
  },
  { ...baseOpts, collection: 'otp_challenges' }
);

export const CustomerSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    mobile: { type: String, required: true, trim: true },
    mobileNormalized: { type: String, required: true, unique: true },
    email: { type: String, default: '', lowercase: true, trim: true },
    address: { type: String, default: '' },
    verified: { type: Boolean, default: false },
    internalNotesByGarage: { type: mongoose.Schema.Types.Mixed, default: {} },
    notifyReminders: { type: Boolean, default: true },
    notifyBookingAlerts: { type: Boolean, default: true },
    anonymizedAt: { type: String, default: null },
    createdAt: { type: String, required: true },
  },
  { ...baseOpts, collection: 'customers' }
);
CustomerSchema.index({ name: 1 });

export const VehicleSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    customerId: { type: String, required: true, index: true },
    type: { type: String, enum: ['car', 'bike'], required: true },
    registrationNumber: { type: String, required: true, uppercase: true, trim: true },
    registrationNormalized: { type: String, required: true },
    make: { type: String, required: true, trim: true },
    model: { type: String, required: true, trim: true },
    year: { type: Number, required: true },
    fuelType: { type: String, enum: ['Petrol', 'Diesel', 'CNG', 'Electric'], required: true },
    odometer: { type: Number, required: true, min: 0 },
    isDefault: { type: Boolean, default: false },
    archived: { type: Boolean, default: false },
    lastServiceDate: { type: String },
    nextServiceDueDate: { type: String },
  },
  { ...baseOpts, collection: 'vehicles' }
);
VehicleSchema.index({ customerId: 1, archived: 1 });
VehicleSchema.index(
  { registrationNormalized: 1 },
  { unique: true, partialFilterExpression: { archived: false } }
);

export const GarageCustomerLinkSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    garageId: { type: String, required: true },
    customerId: { type: String, required: true },
    source: { type: String, enum: ['walk_in', 'booking', 'job'], default: 'booking' },
    linkedAt: { type: String, required: true },
  },
  { ...baseOpts, collection: 'garage_customer_links' }
);
GarageCustomerLinkSchema.index({ garageId: 1, customerId: 1 }, { unique: true });

export const PlatformAuditLogSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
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
  { ...baseOpts, collection: 'platform_audit_logs' }
);
PlatformAuditLogSchema.index({ createdAtMs: -1 });
