export type UserRole = 'customer' | 'mechanic' | 'admin' | 'super_admin';

export type SubscriptionPlan = 'Starter' | 'Growth' | 'Enterprise';
export type SubscriptionStatus = 'Trial' | 'Active' | 'Past Due' | 'Suspended' | 'Archived';

export type VehicleType = 'car' | 'bike';

export type JobStatus =
  | 'Checked-in'
  | 'Inspection'
  | 'Awaiting Approval'
  | 'In Progress'
  | 'Awaiting Parts'
  | 'Quality Check'
  | 'Ready for Delivery'
  | 'Delivered'
  | 'Cancelled';

export type BookingStatus = 'Confirmed' | 'Checked-in' | 'Completed' | 'Cancelled' | 'No-show';

export type PaymentMode = 'Cash' | 'UPI' | 'Card Terminal' | 'Bank Transfer' | 'Online';
export type PaymentStatus = 'Unpaid' | 'Partially Paid' | 'Paid';

export interface Garage {
  id: string;
  name: string;
  city: string;
  address: string;
  contactNumber: string;
  ownerName: string;
  subscriptionPlan: SubscriptionPlan;
  subscriptionStatus: SubscriptionStatus;
  workingHours: string;
  baysCapacity: number;
  holidays: string[];
  gstin: string;
  serviceTaxRate: number;
  partsTaxRate: number;
  invoicePrefix: string;
  invoiceFooter: string;
  upiId: string;
  createdAt: string;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  mobile: string;
  role: UserRole;
  garageId?: string;
  status: 'Pending Verification' | 'Active' | 'Deactivated';
  initials: string;
  customerId?: string;
}

export interface CustomerProfile {
  id: string;
  name: string;
  mobile: string;
  email: string;
  address: string;
  verified: boolean;
  internalNotesByGarage: Record<string, string>;
  notifyReminders: boolean;
  notifyBookingAlerts: boolean;
}

export interface Vehicle {
  id: string;
  customerId: string;
  type: VehicleType;
  registrationNumber: string;
  make: string;
  model: string;
  year: number;
  fuelType: 'Petrol' | 'Diesel' | 'CNG' | 'Electric';
  odometer: number;
  isDefault: boolean;
  archived: boolean;
  lastServiceDate?: string;
  nextServiceDueDate?: string;
}

export interface ServiceType {
  id: string;
  garageId: string;
  name: string;
  vehicleType: 'car' | 'bike' | 'both';
  description: string;
  basePrice: number;
  durationMins: number;
  intervalDays: number;
  intervalKm: number;
  taxRate: number;
  active: boolean;
}

export interface Booking {
  id: string;
  bookingCode: string;
  garageId: string;
  customerId: string;
  vehicleId: string;
  serviceIds: string[];
  date: string;
  slotTime: string;
  notes: string;
  source: 'Customer' | 'Admin';
  status: BookingStatus;
  cancelReason?: string;
  createdAt: string;
}

export interface JobLineItem {
  id: string;
  type: 'service' | 'labour' | 'part';
  refId?: string;
  description: string;
  qty: number;
  unitPrice: number;
  taxRate: number;
  approved: boolean;
  backordered?: boolean;
}

export interface EstimateRequest {
  id: string;
  title: string;
  notes: string;
  requestedBy: string;
  requestedAt: string;
  items: JobLineItem[];
  status: 'Sent' | 'Approved' | 'Rejected' | 'Superseded';
  decidedBy?: string;
  decisionChannel?: 'Portal' | 'Phone' | 'In-person';
  decidedAt?: string;
}

export interface JobStatusEvent {
  id: string;
  fromStatus?: JobStatus;
  toStatus: JobStatus;
  actorName: string;
  actorRole: UserRole;
  timestamp: string;
  note?: string;
}

export interface JobCard {
  id: string;
  jobNumber: string;
  garageId: string;
  bookingId?: string;
  customerId: string;
  vehicleId: string;
  mechanicId?: string;
  odometer: number;
  fuelLevel: 'Empty' | '1/4' | '1/2' | '3/4' | 'Full';
  customerIssues: string;
  damageNotes: string;
  expectedDelivery: string;
  status: JobStatus;
  onHold?: boolean;
  holdReason?: string;
  cancelReason?: string;
  lines: JobLineItem[];
  estimates: EstimateRequest[];
  statusHistory: JobStatusEvent[];
  mechanicNotes: string;
  version: number;
  createdAt: string;
  deliveredAt?: string;
}

export interface PartItem {
  id: string;
  garageId: string;
  sku: string;
  name: string;
  category: string;
  compatibleType: 'car' | 'bike' | 'both';
  unit: string;
  purchasePrice: number;
  sellingPrice: number;
  stock: number;
  reorderLevel: number;
  active: boolean;
}

export interface StockMovement {
  id: string;
  garageId: string;
  partId: string;
  type: 'receipt' | 'job_use' | 'return' | 'correction';
  qtyDelta: number;
  balanceAfter: number;
  reason: string;
  jobNumber?: string;
  actorName: string;
  timestamp: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  garageId: string;
  jobId: string;
  jobNumber: string;
  customerId: string;
  vehicleId: string;
  linesSnapshot: JobLineItem[];
  subtotal: number;
  taxTotal: number;
  discountAmount: number;
  discountReason?: string;
  grandTotal: number;
  status: 'Issued' | 'Cancelled';
  paymentStatus: PaymentStatus;
  issuedAt: string;
  issuedBy: string;
  cancelReason?: string;
  creditNoteRef?: string;
}

export interface PaymentRecord {
  id: string;
  garageId: string;
  invoiceId: string;
  invoiceNumber: string;
  amount: number;
  mode: PaymentMode;
  reference: string;
  date: string;
  recordedBy: string;
  reversed?: boolean;
  reversalReason?: string;
  compensatingForId?: string;
}

export interface AppNotification {
  id: string;
  garageId?: string;
  recipientUserId: string;
  title: string;
  body: string;
  channel: 'in-app' | 'email';
  deliveryStatus: 'Sent' | 'Failed' | 'Retried';
  read: boolean;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  garageId?: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  reason?: string;
  timestamp: string;
}

export const JOB_TRANSITIONS: Record<JobStatus, JobStatus[]> = {
  'Checked-in': ['Inspection', 'In Progress', 'Cancelled'],
  'Inspection': ['Awaiting Approval', 'In Progress', 'Awaiting Parts', 'Cancelled'],
  'Awaiting Approval': ['In Progress', 'Inspection', 'Cancelled'],
  'In Progress': ['Awaiting Approval', 'Awaiting Parts', 'Quality Check', 'Ready for Delivery', 'Cancelled'],
  'Awaiting Parts': ['In Progress', 'Cancelled'],
  'Quality Check': ['Ready for Delivery', 'In Progress', 'Cancelled'],
  'Ready for Delivery': ['Delivered', 'Quality Check', 'Cancelled'],
  'Delivered': [],
  'Cancelled': [],
};
