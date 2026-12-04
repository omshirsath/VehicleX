import {
  FUEL_LEVELS,
  FUEL_TYPES,
  JOB_STATUSES,
  PAYMENT_MODES,
  SUBSCRIPTION_PLANS,
  SUBSCRIPTION_STATUSES,
  VEHICLE_TYPES,
} from '../constants/statuses.js';
import { roundInr } from '../utils/money.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_RE = /^[+\d][\d\s-]{8,16}$/;
const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/;
const PLATE_RE = /^[A-Z]{2}\s?\d{1,2}\s?[A-Z]{1,3}\s?\d{4}$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function str(val, maxLen = 500) {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isFiniteNum(val) {
  return typeof val === 'number' && Number.isFinite(val);
}

export function validateRegister(body) {
  const errors = [];
  const name = str(body.name, 120);
  const mobile = str(body.mobile, 20);
  const email = str(body.email, 160).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';

  if (!name) errors.push({ field: 'name', message: 'Full name is required' });
  if (!MOBILE_RE.test(mobile)) errors.push({ field: 'mobile', message: 'Valid mobile number is required' });
  if (!EMAIL_RE.test(email)) errors.push({ field: 'email', message: 'Valid email address is required' });
  if (!PASSWORD_RE.test(password)) {
    errors.push({
      field: 'password',
      message: 'Password must be at least 8 characters with one letter and one number',
    });
  }
  return { errors, value: { name, mobile, email, password } };
}

export function validateVerifyOtp(body) {
  const errors = [];
  const userId = str(body.userId, 80);
  const otp = str(body.otp, 10);
  if (!userId) errors.push({ field: 'userId', message: 'userId is required' });
  if (!/^\d{6}$/.test(otp)) errors.push({ field: 'otp', message: '6-digit numeric OTP is required' });
  return { errors, value: { userId, otp } };
}

export function validateLogin(body) {
  const errors = [];
  const identifier = str(body.identifier, 160);
  const password = typeof body.password === 'string' ? body.password : '';
  if (!identifier) errors.push({ field: 'identifier', message: 'Email or mobile is required' });
  if (!password) errors.push({ field: 'password', message: 'Password is required' });
  return { errors, value: { identifier, password } };
}

export function validateForgotPassword(body) {
  const errors = [];
  const identifier = str(body.identifier, 160);
  if (!identifier) errors.push({ field: 'identifier', message: 'Registered email or mobile is required' });
  return { errors, value: { identifier } };
}

export function validateResetPassword(body) {
  const errors = [];
  const token = str(body.token, 200);
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
  if (!token) errors.push({ field: 'token', message: 'Reset token is required' });
  if (!PASSWORD_RE.test(newPassword)) {
    errors.push({
      field: 'newPassword',
      message: 'Password must be at least 8 characters with one letter and one number',
    });
  }
  return { errors, value: { token, newPassword } };
}

export function validateAcceptInvite(body) {
  const errors = [];
  const token = str(body.token, 200);
  const password = typeof body.password === 'string' ? body.password : '';
  if (!token) errors.push({ field: 'token', message: 'Invite token is required' });
  if (!PASSWORD_RE.test(password)) {
    errors.push({
      field: 'password',
      message: 'Password must be at least 8 characters with one letter and one number',
    });
  }
  return { errors, value: { token, password } };
}

export function validateCreateGarage(body) {
  const errors = [];
  const name = str(body.name, 120);
  const city = str(body.city, 80) || 'Pune';
  const address = str(body.address, 250);
  const contactNumber = str(body.contactNumber, 25);
  const ownerName = str(body.ownerName, 120);
  const ownerEmail = str(body.ownerEmail, 160).toLowerCase();
  const ownerMobile = str(body.ownerMobile, 20);
  const subscriptionPlan = SUBSCRIPTION_PLANS.includes(body.subscriptionPlan)
    ? body.subscriptionPlan
    : 'Starter';

  if (!name) errors.push({ field: 'name', message: 'Garage name is required' });
  if (!address) errors.push({ field: 'address', message: 'Garage address is required' });
  if (!contactNumber) errors.push({ field: 'contactNumber', message: 'Contact number is required' });
  if (!ownerName) errors.push({ field: 'ownerName', message: 'Owner name is required' });
  if (!EMAIL_RE.test(ownerEmail)) errors.push({ field: 'ownerEmail', message: 'Valid owner email is required' });
  if (!MOBILE_RE.test(ownerMobile)) errors.push({ field: 'ownerMobile', message: 'Valid owner mobile is required' });

  return {
    errors,
    value: { name, city, address, contactNumber, ownerName, ownerEmail, ownerMobile, subscriptionPlan },
  };
}

export function validateSubscriptionUpdate(body) {
  const errors = [];
  const subscriptionPlan = body.subscriptionPlan;
  const subscriptionStatus = body.subscriptionStatus;
  const reason = str(body.reason, 500);
  if (subscriptionPlan && !SUBSCRIPTION_PLANS.includes(subscriptionPlan)) {
    errors.push({ field: 'subscriptionPlan', message: 'Invalid subscription plan' });
  }
  if (!SUBSCRIPTION_STATUSES.includes(subscriptionStatus)) {
    errors.push({ field: 'subscriptionStatus', message: 'Invalid subscription status' });
  }
  if (!reason) errors.push({ field: 'reason', message: 'Reason is mandatory for subscription changes' });
  return { errors, value: { subscriptionPlan, subscriptionStatus, reason } };
}

export function validateGarageSettings(body) {
  const errors = [];
  const updates = {};
  if (body.workingHours !== undefined) updates.workingHours = str(body.workingHours, 120);
  if (body.baysCapacity !== undefined) {
    const cap = Number(body.baysCapacity);
    if (!Number.isInteger(cap) || cap < 1 || cap > 50) {
      errors.push({ field: 'baysCapacity', message: 'baysCapacity must be an integer between 1 and 50' });
    } else {
      updates.baysCapacity = cap;
    }
  }
  if (body.holidays !== undefined) {
    if (!Array.isArray(body.holidays) || body.holidays.some((d) => !ISO_DATE_RE.test(String(d)))) {
      errors.push({ field: 'holidays', message: 'holidays must be an array of YYYY-MM-DD dates' });
    } else {
      updates.holidays = [...new Set(body.holidays)];
    }
  }
  if (body.gstin !== undefined) updates.gstin = str(body.gstin, 20).toUpperCase();
  if (body.serviceTaxRate !== undefined) {
    const r = Number(body.serviceTaxRate);
    if (!isFiniteNum(r) || r < 0 || r > 100) {
      errors.push({ field: 'serviceTaxRate', message: 'serviceTaxRate must be 0..100' });
    } else {
      updates.serviceTaxRate = roundInr(r);
    }
  }
  if (body.partsTaxRate !== undefined) {
    const r = Number(body.partsTaxRate);
    if (!isFiniteNum(r) || r < 0 || r > 100) {
      errors.push({ field: 'partsTaxRate', message: 'partsTaxRate must be 0..100' });
    } else {
      updates.partsTaxRate = roundInr(r);
    }
  }
  if (body.invoicePrefix !== undefined) updates.invoicePrefix = str(body.invoicePrefix, 24);
  if (body.invoiceFooter !== undefined) updates.invoiceFooter = str(body.invoiceFooter, 500);
  if (body.upiId !== undefined) updates.upiId = str(body.upiId, 100);
  return { errors, value: updates };
}

export function validateInviteStaff(body) {
  const errors = [];
  const name = str(body.name, 120);
  const email = str(body.email, 160).toLowerCase();
  const mobile = str(body.mobile, 20);
  const role = body.role;
  if (!name) errors.push({ field: 'name', message: 'Staff name is required' });
  if (!EMAIL_RE.test(email)) errors.push({ field: 'email', message: 'Valid email is required' });
  if (!MOBILE_RE.test(mobile)) errors.push({ field: 'mobile', message: 'Valid mobile is required' });
  if (role !== 'admin' && role !== 'mechanic') {
    errors.push({ field: 'role', message: 'Role must be admin or mechanic' });
  }
  return { errors, value: { name, email, mobile, role } };
}

export function validateCreateVehicle(body) {
  const errors = [];
  const customerId = body.customerId ? str(body.customerId, 80) : undefined;
  const type = body.type;
  const registrationNumber = str(body.registrationNumber, 20).toUpperCase().replace(/\s+/g, ' ');
  const make = str(body.make, 80);
  const model = str(body.model, 80);
  const year = Number(body.year);
  const fuelType = body.fuelType;
  const odometer = body.odometer === undefined ? 0 : Number(body.odometer);

  if (!VEHICLE_TYPES.includes(type)) errors.push({ field: 'type', message: 'Vehicle type must be car or bike' });
  if (!PLATE_RE.test(registrationNumber)) {
    errors.push({ field: 'registrationNumber', message: 'Enter a valid registration number (e.g. MH 12 AB 4821)' });
  }
  if (!make) errors.push({ field: 'make', message: 'Make is required' });
  if (!model) errors.push({ field: 'model', message: 'Model is required' });
  if (!Number.isInteger(year) || year < 1980 || year > 2026) {
    errors.push({ field: 'year', message: 'Year must be between 1980 and 2026' });
  }
  if (!FUEL_TYPES.includes(fuelType)) errors.push({ field: 'fuelType', message: 'Invalid fuelType' });
  if (!isFiniteNum(odometer) || odometer < 0) {
    errors.push({ field: 'odometer', message: 'Odometer must be >= 0' });
  }
  return {
    errors,
    value: { customerId, type, registrationNumber, make, model, year, fuelType, odometer },
  };
}

export function validateCreateService(body) {
  const errors = [];
  const name = str(body.name, 120);
  const vehicleType = body.vehicleType;
  const description = str(body.description, 400);
  const basePrice = Number(body.basePrice);
  const durationMins = Number(body.durationMins);
  const intervalDays = body.intervalDays === undefined ? 180 : Number(body.intervalDays);
  const intervalKm = body.intervalKm === undefined ? 10000 : Number(body.intervalKm);
  const taxRate = body.taxRate === undefined ? 18 : Number(body.taxRate);
  const active = body.active === undefined ? true : Boolean(body.active);

  if (!name) errors.push({ field: 'name', message: 'Service name is required' });
  if (!['car', 'bike', 'both'].includes(vehicleType)) {
    errors.push({ field: 'vehicleType', message: 'vehicleType must be car, bike, or both' });
  }
  if (!isFiniteNum(basePrice) || basePrice < 0) {
    errors.push({ field: 'basePrice', message: 'basePrice must be non-negative' });
  }
  if (!isFiniteNum(durationMins) || durationMins <= 0) {
    errors.push({ field: 'durationMins', message: 'durationMins must be > 0' });
  }
  if (!isFiniteNum(taxRate) || taxRate < 0 || taxRate > 100) {
    errors.push({ field: 'taxRate', message: 'taxRate must be 0..100' });
  }
  return {
    errors,
    value: {
      name,
      vehicleType,
      description,
      basePrice: roundInr(basePrice),
      durationMins,
      intervalDays,
      intervalKm,
      taxRate: roundInr(taxRate),
      active,
    },
  };
}

export function validateCreateBooking(body) {
  const errors = [];
  const vehicleId = str(body.vehicleId, 80);
  const customerId = body.customerId ? str(body.customerId, 80) : undefined;
  const serviceIds = Array.isArray(body.serviceIds) ? body.serviceIds.map((s) => str(s, 80)).filter(Boolean) : [];
  const date = str(body.date, 20);
  const slotTime = str(body.slotTime, 30);
  const notes = str(body.notes, 500);

  if (!vehicleId) errors.push({ field: 'vehicleId', message: 'vehicleId is required' });
  if (serviceIds.length === 0) errors.push({ field: 'serviceIds', message: 'Select at least one service' });
  if (!ISO_DATE_RE.test(date)) errors.push({ field: 'date', message: 'date must be YYYY-MM-DD' });
  if (!slotTime) errors.push({ field: 'slotTime', message: 'slotTime is required' });

  return { errors, value: { customerId, vehicleId, serviceIds, date, slotTime, notes } };
}

export function validateRescheduleBooking(body) {
  const errors = [];
  const date = str(body.date || body.newDate, 20);
  const slotTime = str(body.slotTime || body.newSlot, 30);
  const overrideReason = str(body.overrideReason || body.adminOverrideReason, 500);
  if (!ISO_DATE_RE.test(date)) errors.push({ field: 'date', message: 'date must be YYYY-MM-DD' });
  if (!slotTime) errors.push({ field: 'slotTime', message: 'slotTime is required' });
  return { errors, value: { date, slotTime, overrideReason } };
}

export function validateCheckIn(body) {
  const errors = [];
  const bookingId = body.bookingId ? str(body.bookingId, 80) : undefined;
  const customerId = str(body.customerId, 80);
  const vehicleId = str(body.vehicleId, 80);
  const mechanicId = body.mechanicId ? str(body.mechanicId, 80) : undefined;
  const odometer = Number(body.odometer);
  const odometerOverrideReason = str(body.odometerOverrideReason, 500);
  const fuelLevel = FUEL_LEVELS.includes(body.fuelLevel) ? body.fuelLevel : '1/2';
  const customerIssues = str(body.customerIssues, 1000) || 'Routine service check-in';
  const damageNotes = str(body.damageNotes, 1000) || 'None noted';
  const expectedDelivery = str(body.expectedDelivery, 80) || 'Today, 06:00 PM IST';

  if (!customerId) errors.push({ field: 'customerId', message: 'customerId is required' });
  if (!vehicleId) errors.push({ field: 'vehicleId', message: 'vehicleId is required' });
  if (!isFiniteNum(odometer) || odometer < 0) {
    errors.push({ field: 'odometer', message: 'Valid numeric odometer is required' });
  }

  return {
    errors,
    value: {
      bookingId,
      customerId,
      vehicleId,
      mechanicId,
      odometer,
      odometerOverrideReason,
      fuelLevel,
      customerIssues,
      damageNotes,
      expectedDelivery,
    },
  };
}

export function validateJobStatusUpdate(body) {
  const errors = [];
  const status = body.status || body.nextStatus;
  const note = str(body.note, 500);
  const overrideReason = str(body.overrideReason, 500);
  const expectedVersion = body.expectedVersion === undefined ? undefined : Number(body.expectedVersion);

  if (!JOB_STATUSES.includes(status)) {
    errors.push({ field: 'status', message: 'Invalid job status' });
  }
  if (expectedVersion !== undefined && !Number.isInteger(expectedVersion)) {
    errors.push({ field: 'expectedVersion', message: 'expectedVersion must be an integer' });
  }
  return { errors, value: { status, note, overrideReason, expectedVersion } };
}

export function validateJobLine(body) {
  const errors = [];
  const type = body.type;
  const refId = body.refId ? str(body.refId, 80) : undefined;
  const description = str(body.description, 200);
  const qty = Number(body.qty);
  const unitPrice = Number(body.unitPrice);
  const taxRate = body.taxRate === undefined ? 18 : Number(body.taxRate);
  const overrideStockReason = str(body.overrideStockReason, 500);
  const expectedVersion = body.expectedVersion === undefined ? undefined : Number(body.expectedVersion);

  if (!['service', 'labour', 'part'].includes(type)) {
    errors.push({ field: 'type', message: 'type must be service, labour, or part' });
  }
  if (!description) errors.push({ field: 'description', message: 'description is required' });
  if (!isFiniteNum(qty) || qty <= 0) errors.push({ field: 'qty', message: 'Quantity must be greater than zero' });
  if (!isFiniteNum(unitPrice) || unitPrice < 0) {
    errors.push({ field: 'unitPrice', message: 'unitPrice must be >= 0' });
  }
  if (!isFiniteNum(taxRate) || taxRate < 0 || taxRate > 100) {
    errors.push({ field: 'taxRate', message: 'taxRate must be 0..100' });
  }

  return {
    errors,
    value: {
      line: { type, refId, description, qty, unitPrice: roundInr(unitPrice), taxRate: roundInr(taxRate) },
      overrideStockReason,
      expectedVersion,
    },
  };
}

export function validateCreateEstimate(body) {
  const errors = [];
  const title = str(body.title, 150);
  const notes = str(body.notes, 500);
  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (!title) errors.push({ field: 'title', message: 'Estimate title is required' });
  if (rawItems.length === 0) errors.push({ field: 'items', message: 'At least one estimate item is required' });

  const items = [];
  for (let i = 0; i < rawItems.length; i += 1) {
    const res = validateJobLine(rawItems[i] || {});
    if (res.errors.length > 0) {
      errors.push(...res.errors.map((e) => ({ field: `items[${i}].${e.field}`, message: e.message })));
    } else {
      items.push(res.value.line);
    }
  }
  return { errors, value: { title, notes, items } };
}

export function validateCreatePart(body) {
  const errors = [];
  const sku = str(body.sku, 40).toUpperCase();
  const name = str(body.name, 120);
  const category = str(body.category, 80) || 'General';
  const compatibleType = ['car', 'bike', 'both'].includes(body.compatibleType) ? body.compatibleType : 'both';
  const unit = str(body.unit, 30) || 'Piece';
  const purchasePrice = Number(body.purchasePrice);
  const sellingPrice = Number(body.sellingPrice);
  const stock = Number(body.stock ?? 0);
  const reorderLevel = Number(body.reorderLevel ?? 2);

  if (!sku) errors.push({ field: 'sku', message: 'SKU is required' });
  if (!name) errors.push({ field: 'name', message: 'Part name is required' });
  if (!isFiniteNum(purchasePrice) || purchasePrice < 0) {
    errors.push({ field: 'purchasePrice', message: 'purchasePrice must be >= 0' });
  }
  if (!isFiniteNum(sellingPrice) || sellingPrice < 0) {
    errors.push({ field: 'sellingPrice', message: 'sellingPrice must be >= 0' });
  }
  if (!isFiniteNum(stock) || stock < 0) errors.push({ field: 'stock', message: 'Opening stock must be >= 0' });
  if (!isFiniteNum(reorderLevel) || reorderLevel < 0) {
    errors.push({ field: 'reorderLevel', message: 'reorderLevel must be >= 0' });
  }

  return {
    errors,
    value: {
      sku,
      name,
      category,
      compatibleType,
      unit,
      purchasePrice: roundInr(purchasePrice),
      sellingPrice: roundInr(sellingPrice),
      stock,
      reorderLevel,
    },
  };
}

export function validatePartMovement(body) {
  const errors = [];
  const type = body.type;
  const qtyDelta = Number(body.qtyDelta);
  const reason = str(body.reason, 500);
  if (type !== 'receipt' && type !== 'correction') {
    errors.push({ field: 'type', message: 'type must be receipt or correction' });
  }
  if (!isFiniteNum(qtyDelta) || qtyDelta === 0) {
    errors.push({ field: 'qtyDelta', message: 'qtyDelta must be a non-zero number' });
  }
  if (type === 'receipt' && qtyDelta < 0) {
    errors.push({ field: 'qtyDelta', message: 'receipt qtyDelta must be positive' });
  }
  if (!reason) errors.push({ field: 'reason', message: 'Reason is mandatory for stock movements' });
  return { errors, value: { type, qtyDelta, reason } };
}

export function validateCreateInvoice(body) {
  const errors = [];
  const jobId = str(body.jobId, 80);
  const discountAmount = body.discountAmount === undefined ? 0 : Number(body.discountAmount);
  const discountReason = str(body.discountReason, 500);

  if (!jobId) errors.push({ field: 'jobId', message: 'jobId is required' });
  if (!isFiniteNum(discountAmount) || discountAmount < 0) {
    errors.push({ field: 'discountAmount', message: 'discountAmount must be >= 0' });
  }
  if (discountAmount > 0 && !discountReason) {
    errors.push({ field: 'discountReason', message: 'Discount reason is required (FR-BILL-03)' });
  }
  return {
    errors,
    value: { jobId, discountAmount: roundInr(discountAmount), discountReason },
  };
}

export function validateRecordPayment(body) {
  const errors = [];
  const invoiceId = str(body.invoiceId, 80);
  const amount = Number(body.amount);
  const mode = body.mode;
  const reference = str(body.reference, 120);

  if (!invoiceId) errors.push({ field: 'invoiceId', message: 'invoiceId is required' });
  if (!isFiniteNum(amount) || amount <= 0) {
    errors.push({ field: 'amount', message: 'Payment amount must be greater than zero' });
  }
  if (!PAYMENT_MODES.includes(mode)) {
    errors.push({ field: 'mode', message: 'Invalid payment mode' });
  }
  if (mode && mode !== 'Cash' && !reference) {
    errors.push({ field: 'reference', message: `Reference ID is required for ${mode} payments` });
  }

  return {
    errors,
    value: { invoiceId, amount: roundInr(amount), mode, reference: reference || 'CASH-COUNTER' },
  };
}

export function validateUpdateService(body) {
  const errors = [];
  const updates = {};
  if (body.name !== undefined) {
    const name = str(body.name, 120);
    if (!name) errors.push({ field: 'name', message: 'Service name cannot be empty' });
    else updates.name = name;
  }
  if (body.vehicleType !== undefined) {
    if (!['car', 'bike', 'both'].includes(body.vehicleType)) {
      errors.push({ field: 'vehicleType', message: 'vehicleType must be car, bike, or both' });
    } else {
      updates.vehicleType = body.vehicleType;
    }
  }
  if (body.description !== undefined) updates.description = str(body.description, 400);
  if (body.basePrice !== undefined) {
    const basePrice = Number(body.basePrice);
    if (!isFiniteNum(basePrice) || basePrice < 0) {
      errors.push({ field: 'basePrice', message: 'basePrice must be non-negative' });
    } else {
      updates.basePrice = roundInr(basePrice);
    }
  }
  if (body.durationMins !== undefined) {
    const durationMins = Number(body.durationMins);
    if (!isFiniteNum(durationMins) || durationMins <= 0) {
      errors.push({ field: 'durationMins', message: 'durationMins must be > 0' });
    } else {
      updates.durationMins = durationMins;
    }
  }
  if (body.intervalDays !== undefined) {
    const intervalDays = Number(body.intervalDays);
    if (!isFiniteNum(intervalDays) || intervalDays < 0) {
      errors.push({ field: 'intervalDays', message: 'intervalDays must be >= 0' });
    } else {
      updates.intervalDays = intervalDays;
    }
  }
  if (body.intervalKm !== undefined) {
    const intervalKm = Number(body.intervalKm);
    if (!isFiniteNum(intervalKm) || intervalKm < 0) {
      errors.push({ field: 'intervalKm', message: 'intervalKm must be >= 0' });
    } else {
      updates.intervalKm = intervalKm;
    }
  }
  if (body.taxRate !== undefined) {
    const taxRate = Number(body.taxRate);
    if (!isFiniteNum(taxRate) || taxRate < 0 || taxRate > 100) {
      errors.push({ field: 'taxRate', message: 'taxRate must be 0..100' });
    } else {
      updates.taxRate = roundInr(taxRate);
    }
  }
  if (body.active !== undefined) updates.active = Boolean(body.active);
  return { errors, value: updates };
}

export function validateUpdateVehicle(body) {
  const errors = [];
  const updates = {};
  if (body.registrationNumber !== undefined) {
    const plate = str(body.registrationNumber, 20).toUpperCase().replace(/\s+/g, ' ');
    if (!PLATE_RE.test(plate)) {
      errors.push({ field: 'registrationNumber', message: 'Enter a valid registration number (e.g. MH 12 AB 4821)' });
    } else {
      updates.registrationNumber = plate;
    }
  }
  if (body.make !== undefined) {
    const make = str(body.make, 80);
    if (!make) errors.push({ field: 'make', message: 'Make cannot be empty' });
    else updates.make = make;
  }
  if (body.model !== undefined) {
    const model = str(body.model, 80);
    if (!model) errors.push({ field: 'model', message: 'Model cannot be empty' });
    else updates.model = model;
  }
  if (body.odometer !== undefined) {
    const odometer = Number(body.odometer);
    if (!isFiniteNum(odometer) || odometer < 0) {
      errors.push({ field: 'odometer', message: 'Odometer must be >= 0' });
    } else {
      updates.odometer = odometer;
    }
  }
  if (body.archived !== undefined) updates.archived = Boolean(body.archived);
  if (body.reason !== undefined) updates.reason = str(body.reason, 500);
  return { errors, value: updates };
}

export function validateWalkInCustomer(body) {
  const errors = [];
  const name = str(body.name, 120);
  const mobile = str(body.mobile, 20);
  const email = body.email !== undefined ? str(body.email, 160).toLowerCase() : '';
  const address = body.address !== undefined ? str(body.address, 250) : '';
  if (!name) errors.push({ field: 'name', message: 'Customer name is required' });
  if (!MOBILE_RE.test(mobile)) errors.push({ field: 'mobile', message: 'Valid mobile number is required' });
  if (email && !EMAIL_RE.test(email)) errors.push({ field: 'email', message: 'Valid email address is required' });
  return { errors, value: { name, mobile, email, address } };
}

export function validateReasonRequired(body) {
  const errors = [];
  const reason = str(body.reason, 500);
  if (!reason) errors.push({ field: 'reason', message: 'Reason is mandatory' });
  return { errors, value: { reason } };
}
