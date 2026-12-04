export const USER_STATUS = Object.freeze({
  PENDING_VERIFICATION: 'Pending Verification',
  ACTIVE: 'Active',
  DEACTIVATED: 'Deactivated',
});

export const SUBSCRIPTION_PLANS = ['Starter', 'Growth', 'Enterprise'];
export const SUBSCRIPTION_STATUSES = ['Trial', 'Active', 'Past Due', 'Suspended', 'Archived'];
export const READ_ONLY_SUBSCRIPTION_STATUSES = new Set(['Suspended', 'Archived']);

export const BOOKING_STATUSES = ['Confirmed', 'Checked-in', 'Completed', 'Cancelled', 'No-show'];

export const JOB_STATUSES = [
  'Checked-in',
  'Inspection',
  'Awaiting Approval',
  'In Progress',
  'Awaiting Parts',
  'Quality Check',
  'Ready for Delivery',
  'Delivered',
  'Cancelled',
];

export const JOB_TRANSITIONS = Object.freeze({
  'Checked-in': ['Inspection', 'In Progress', 'Cancelled'],
  Inspection: ['Awaiting Approval', 'In Progress', 'Awaiting Parts', 'Cancelled'],
  'Awaiting Approval': ['In Progress', 'Inspection', 'Cancelled'],
  'In Progress': ['Awaiting Approval', 'Awaiting Parts', 'Quality Check', 'Ready for Delivery', 'Cancelled'],
  'Awaiting Parts': ['In Progress', 'Cancelled'],
  'Quality Check': ['Ready for Delivery', 'In Progress', 'Cancelled'],
  'Ready for Delivery': ['Delivered', 'Quality Check', 'Cancelled'],
  Delivered: [],
  Cancelled: [],
});

export const PAYMENT_MODES = ['Cash', 'UPI', 'Card Terminal', 'Bank Transfer', 'Online'];
export const PAYMENT_STATUSES = ['Unpaid', 'Partially Paid', 'Paid'];
export const FUEL_LEVELS = ['Empty', '1/4', '1/2', '3/4', 'Full'];
export const VEHICLE_TYPES = ['car', 'bike'];
export const FUEL_TYPES = ['Petrol', 'Diesel', 'CNG', 'Electric'];

export const DEFAULT_SLOTS = [
  '09:00 AM IST',
  '09:30 AM IST',
  '10:00 AM IST',
  '11:30 AM IST',
  '12:30 PM IST',
  '01:30 PM IST',
  '03:00 PM IST',
  '04:30 PM IST',
  '05:00 PM IST',
];
