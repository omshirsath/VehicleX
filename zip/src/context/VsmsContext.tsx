import React, { createContext, useContext, useMemo, useState } from 'react';
import {
  SEED_AUDIT_LOGS,
  SEED_BOOKINGS,
  SEED_CUSTOMERS,
  SEED_GARAGES,
  SEED_INVOICES,
  SEED_JOBS,
  SEED_NOTIFICATIONS,
  SEED_PARTS,
  SEED_PAYMENTS,
  SEED_SERVICES,
  SEED_STOCK_MOVEMENTS,
  SEED_USERS,
  SEED_VEHICLES,
} from '../data/seedData';
import {
  AppNotification,
  AuditLogEntry,
  Booking,
  BookingStatus,
  CustomerProfile,
  EstimateRequest,
  Garage,
  Invoice,
  JOB_TRANSITIONS,
  JobCard,
  JobLineItem,
  JobStatus,
  PartItem,
  PaymentMode,
  PaymentRecord,
  ServiceType,
  StockMovement,
  SubscriptionPlan,
  SubscriptionStatus,
  UserAccount,
  UserRole,
  Vehicle,
  VehicleType,
} from '../types/vsms';

interface ActionResult {
  ok: boolean;
  message: string;
  id?: string;
}

interface VsmsContextValue {
  // Session & Tenant context
  currentUser: UserAccount;
  isAuthenticated: boolean;
  activeGarageId: string;
  activeGarage: Garage;
  offlineMode: boolean;
  setOfflineMode: (v: boolean) => void;
  setActiveGarageId: (garageId: string) => void;
  switchDemoUser: (userId: string) => void;
  login: (identifier: string, password: string) => ActionResult;
  registerCustomer: (data: { name: string; mobile: string; email: string; password: string }) => ActionResult & { otpCode?: string };
  verifyCustomerOtp: (userId: string, otp: string) => ActionResult;
  logout: () => void;

  // All data collections (raw for super_admin or scoped via selectors)
  garages: Garage[];
  users: UserAccount[];
  customers: CustomerProfile[];
  vehicles: Vehicle[];
  services: ServiceType[];
  bookings: Booking[];
  jobs: JobCard[];
  parts: PartItem[];
  stockMovements: StockMovement[];
  invoices: Invoice[];
  payments: PaymentRecord[];
  notifications: AppNotification[];
  auditLogs: AuditLogEntry[];

  // Customer actions
  addVehicle: (data: {
    customerId: string;
    type: VehicleType;
    registrationNumber: string;
    make: string;
    model: string;
    year: number;
    fuelType: 'Petrol' | 'Diesel' | 'CNG' | 'Electric';
    odometer: number;
  }) => ActionResult;
  setDefaultVehicle: (vehicleId: string) => void;
  createBooking: (data: {
    garageId: string;
    customerId: string;
    vehicleId: string;
    serviceIds: string[];
    date: string;
    slotTime: string;
    notes: string;
    source: 'Customer' | 'Admin';
  }) => ActionResult;
  rescheduleBooking: (bookingId: string, newDate: string, newSlot: string, adminOverrideReason?: string) => ActionResult;
  cancelBooking: (bookingId: string, reason: string) => ActionResult;
  markBookingNoShow: (bookingId: string, reason?: string) => ActionResult;
  decideEstimate: (
    jobId: string,
    estimateId: string,
    decision: 'Approved' | 'Rejected',
    channel: 'Portal' | 'Phone' | 'In-person',
    actorNameOverride?: string
  ) => ActionResult;
  updateCustomerPreferences: (customerId: string, prefs: { notifyReminders: boolean; notifyBookingAlerts: boolean }) => void;

  // Admin & Mechanic Job actions
  checkInJob: (data: {
    garageId: string;
    bookingId?: string;
    customerId: string;
    vehicleId: string;
    odometer: number;
    odometerOverrideReason?: string;
    fuelLevel: JobCard['fuelLevel'];
    customerIssues: string;
    damageNotes: string;
    expectedDelivery: string;
    mechanicId?: string;
  }) => ActionResult;
  assignMechanic: (jobId: string, mechanicId: string) => ActionResult;
  transitionJobStatus: (jobId: string, nextStatus: JobStatus, note?: string, overrideReason?: string) => ActionResult;
  updateJobNotes: (jobId: string, notes: string) => ActionResult;
  addJobLine: (
    jobId: string,
    line: { type: 'service' | 'labour' | 'part'; refId?: string; description: string; qty: number; unitPrice: number; taxRate: number },
    overrideStockReason?: string
  ) => ActionResult;
  removeJobLine: (jobId: string, lineId: string) => ActionResult;
  createEstimateRequest: (
    jobId: string,
    title: string,
    notes: string,
    items: Array<{ type: 'service' | 'labour' | 'part'; refId?: string; description: string; qty: number; unitPrice: number; taxRate: number }>
  ) => ActionResult;
  holdOrCancelJob: (jobId: string, mode: 'hold' | 'cancel', reason: string) => ActionResult;

  // Inventory actions
  createPart: (data: Omit<PartItem, 'id' | 'garageId' | 'active'>) => ActionResult;
  adjustPartStock: (partId: string, type: 'receipt' | 'correction', qtyDelta: number, reason: string) => ActionResult;

  // Services & Customers (Admin)
  createCustomerAdmin: (data: { name: string; mobile: string; email: string; address: string }) => ActionResult;
  updateCustomerNotes: (customerId: string, note: string) => void;
  saveServiceType: (data: Omit<ServiceType, 'id' | 'garageId'>, existingId?: string) => ActionResult;
  toggleServiceActive: (serviceId: string) => ActionResult;

  // Billing & Payments
  generateInvoice: (jobId: string, discountAmount: number, discountReason?: string) => ActionResult;
  cancelInvoice: (invoiceId: string, reason: string) => ActionResult;
  recordPayment: (data: {
    invoiceId: string;
    amount: number;
    mode: PaymentMode;
    reference: string;
  }) => ActionResult;
  reversePayment: (paymentId: string, reason: string) => ActionResult;

  // Staff & Garage settings
  inviteStaff: (data: { name: string; email: string; mobile: string; role: 'admin' | 'mechanic' }) => ActionResult;
  toggleStaffStatus: (userId: string) => ActionResult;
  updateGarageSettings: (updates: Partial<Garage>) => ActionResult;

  // Super Admin actions
  onboardGarage: (data: {
    name: string;
    city: string;
    address: string;
    contactNumber: string;
    ownerName: string;
    ownerEmail: string;
    ownerMobile: string;
    plan: SubscriptionPlan;
  }) => ActionResult;
  updateGarageSubscription: (garageId: string, plan: SubscriptionPlan, status: SubscriptionStatus, reason: string) => ActionResult;
  testCrossTenantAccess: (targetGarageId: string) => ActionResult;

  // Notifications
  markNotificationsRead: () => void;

  // UI Toast
  toast: { id: number; type: 'success' | 'error' | 'info'; message: string } | null;
  dismissToast: () => void;
  showToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const VsmsContext = createContext<VsmsContextValue | null>(null);

const nowIstLabel = () => {
  const d = new Date();
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).toUpperCase() + ' IST';
};

const todayDisplay = () => '03 Dec 2026';

export function VsmsProvider({ children }: { children: React.ReactNode }) {
  const [garages, setGarages] = useState<Garage[]>(SEED_GARAGES);
  const [users, setUsers] = useState<UserAccount[]>(SEED_USERS);
  const [customers, setCustomers] = useState<CustomerProfile[]>(SEED_CUSTOMERS);
  const [vehicles, setVehicles] = useState<Vehicle[]>(SEED_VEHICLES);
  const [services, setServices] = useState<ServiceType[]>(SEED_SERVICES);
  const [bookings, setBookings] = useState<Booking[]>(SEED_BOOKINGS);
  const [jobs, setJobs] = useState<JobCard[]>(SEED_JOBS);
  const [parts, setParts] = useState<PartItem[]>(SEED_PARTS);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>(SEED_STOCK_MOVEMENTS);
  const [invoices, setInvoices] = useState<Invoice[]>(SEED_INVOICES);
  const [payments, setPayments] = useState<PaymentRecord[]>(SEED_PAYMENTS);
  const [notifications, setNotifications] = useState<AppNotification[]>(SEED_NOTIFICATIONS);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(SEED_AUDIT_LOGS);

  const [currentUserId, setCurrentUserId] = useState<string>('usr-suresh');
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(true);
  const [activeGarageId, setActiveGarageId] = useState<string>('garage-apex');
  const [offlineMode, setOfflineMode] = useState<boolean>(false);
  const [pendingOtpByUser, setPendingOtpByUser] = useState<Record<string, { code: string; attempts: number }>>({});
  const [toast, setToast] = useState<{ id: number; type: 'success' | 'error' | 'info'; message: string } | null>(null);

  const currentUser = useMemo(
    () => users.find((u) => u.id === currentUserId) || users[0],
    [users, currentUserId]
  );

  const activeGarage = useMemo(() => {
    const targetId = currentUser.garageId || activeGarageId;
    return garages.find((g) => g.id === targetId) || garages[0];
  }, [garages, currentUser, activeGarageId]);

  const showToast = (type: 'success' | 'error' | 'info', message: string) => {
    setToast({ id: Date.now(), type, message });
  };

  const dismissToast = () => setToast(null);

  const appendAudit = (
    action: string,
    entityType: string,
    entityId: string,
    details: string,
    reason?: string,
    garageId?: string
  ) => {
    const entry: AuditLogEntry = {
      id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      garageId: garageId ?? (currentUser.role === 'super_admin' ? undefined : activeGarage.id),
      actorName: currentUser.name,
      actorRole: currentUser.role,
      action,
      entityType,
      entityId,
      details,
      reason,
      timestamp: `${todayDisplay()}, ${nowIstLabel()}`,
    };
    setAuditLogs((prev) => [entry, ...prev]);
  };

  const pushNotification = (
    recipientUserId: string,
    title: string,
    body: string,
    channel: 'in-app' | 'email' = 'in-app',
    garageId?: string
  ) => {
    const item: AppNotification = {
      id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      garageId: garageId ?? activeGarage.id,
      recipientUserId,
      title,
      body,
      channel,
      deliveryStatus: 'Sent',
      read: false,
      createdAt: `${todayDisplay()}, ${nowIstLabel()}`,
    };
    setNotifications((prev) => [item, ...prev]);
  };

  const guardOnline = (): ActionResult | null => {
    if (offlineMode) {
      return {
        ok: false,
        message: 'Not saved: workshop network is offline. Retry once connected.',
      };
    }
    return null;
  };

  const guardGarageWritable = (garageId: string): ActionResult | null => {
    const g = garages.find((x) => x.id === garageId);
    if (!g) return { ok: false, message: 'Garage not found.' };
    if (g.subscriptionStatus === 'Suspended' || g.subscriptionStatus === 'Archived') {
      return {
        ok: false,
        message: `${g.name} is currently ${g.subscriptionStatus}. New bookings and job creation are blocked; read-only access remains active.`,
      };
    }
    return null;
  };

  const switchDemoUser = (userId: string) => {
    const u = users.find((x) => x.id === userId);
    if (!u) return;
    setCurrentUserId(u.id);
    setIsAuthenticated(true);
    if (u.garageId) {
      setActiveGarageId(u.garageId);
    }
    showToast('info', `Switched session to ${u.name} (${u.role.replace('_', ' ')})`);
  };

  const login = (identifier: string, password: string): ActionResult => {
    const clean = identifier.trim().toLowerCase();
    if (!clean || !password) {
      return { ok: false, message: 'Enter your registered email/mobile and password.' };
    }
    const found = users.find(
      (u) => u.email.toLowerCase() === clean || u.mobile.replace(/\s+/g, '') === clean.replace(/\s+/g, '')
    );
    if (!found) {
      return { ok: false, message: 'Invalid credentials. Please check your email/mobile or password.' };
    }
    if (found.status === 'Deactivated') {
      return { ok: false, message: 'Account deactivated by Garage Admin. Contact your workshop manager.' };
    }
    setCurrentUserId(found.id);
    setIsAuthenticated(true);
    if (found.garageId) setActiveGarageId(found.garageId);
    appendAudit('Login success', 'User', found.id, `Authenticated as ${found.role}`, undefined, found.garageId);
    return { ok: true, message: `Welcome back, ${found.name}` };
  };

  const registerCustomer = (data: { name: string; mobile: string; email: string; password: string }) => {
    if (!data.name.trim() || !data.mobile.trim() || !data.email.trim()) {
      return { ok: false, message: 'All fields are required.' };
    }
    if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(data.password)) {
      return { ok: false, message: 'Password must be at least 8 characters with one letter and one number.' };
    }
    const exists = users.some(
      (u) => u.email.toLowerCase() === data.email.trim().toLowerCase() || u.mobile === data.mobile.trim()
    );
    if (exists) {
      return { ok: false, message: 'Unable to complete registration with these details. Try logging in or resetting password.' };
    }
    const newCustId = `cust-${Date.now()}`;
    const newUserId = `usr-${Date.now()}`;
    const initials = data.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() || '')
      .join('');
    const newUser: UserAccount = {
      id: newUserId,
      name: data.name.trim(),
      email: data.email.trim(),
      mobile: data.mobile.trim(),
      role: 'customer',
      status: 'Pending Verification',
      initials: initials || 'CU',
      customerId: newCustId,
    };
    const newCust: CustomerProfile = {
      id: newCustId,
      name: data.name.trim(),
      email: data.email.trim(),
      mobile: data.mobile.trim(),
      address: 'Pune',
      verified: false,
      internalNotesByGarage: {},
      notifyReminders: true,
      notifyBookingAlerts: true,
    };
    const otpCode = '482910';
    setUsers((prev) => [...prev, newUser]);
    setCustomers((prev) => [...prev, newCust]);
    setPendingOtpByUser((prev) => ({ ...prev, [newUserId]: { code: otpCode, attempts: 0 } }));
    return { ok: true, message: `OTP sent to ${data.mobile}.`, id: newUserId, otpCode };
  };

  const verifyCustomerOtp = (userId: string, otp: string): ActionResult => {
    const pending = pendingOtpByUser[userId];
    if (!pending) return { ok: false, message: 'No active OTP challenge found.' };
    if (pending.attempts >= 5) {
      return { ok: false, message: 'Verification locked for 15 minutes after 5 failed attempts.' };
    }
    if (otp.trim() !== pending.code) {
      setPendingOtpByUser((prev) => ({
        ...prev,
        [userId]: { ...pending, attempts: pending.attempts + 1 },
      }));
      return { ok: false, message: `Invalid OTP. ${4 - pending.attempts} attempts remaining.` };
    }
    const u = users.find((x) => x.id === userId);
    setUsers((prev) => prev.map((x) => (x.id === userId ? { ...x, status: 'Active' } : x)));
    if (u?.customerId) {
      setCustomers((prev) => prev.map((c) => (c.id === u.customerId ? { ...c, verified: true } : c)));
    }
    setCurrentUserId(userId);
    setIsAuthenticated(true);
    showToast('success', 'Account verified and logged in.');
    return { ok: true, message: 'Account verified.' };
  };

  const logout = () => {
    setIsAuthenticated(false);
  };

  const addVehicle = (data: {
    customerId: string;
    type: VehicleType;
    registrationNumber: string;
    make: string;
    model: string;
    year: number;
    fuelType: 'Petrol' | 'Diesel' | 'CNG' | 'Electric';
    odometer: number;
  }): ActionResult => {
    const net = guardOnline();
    if (net) return net;
    const plate = data.registrationNumber.trim().toUpperCase();
    if (!/^[A-Z]{2}\s?\d{1,2}\s?[A-Z]{1,3}\s?\d{4}$/.test(plate)) {
      return { ok: false, message: 'Enter a valid registration number (e.g. MH 12 AB 4821).' };
    }
    if (data.year > 2026 || data.year < 1980) {
      return { ok: false, message: 'Vehicle year cannot be in the future.' };
    }
    if (vehicles.some((v) => !v.archived && v.registrationNumber.replace(/\s+/g, '') === plate.replace(/\s+/g, ''))) {
      return { ok: false, message: `Registration ${plate} is already registered on an active vehicle.` };
    }
    const hasExisting = vehicles.some((v) => v.customerId === data.customerId && !v.archived);
    const newVeh: Vehicle = {
      id: `veh-${Date.now()}`,
      customerId: data.customerId,
      type: data.type,
      registrationNumber: plate,
      make: data.make.trim(),
      model: data.model.trim(),
      year: data.year,
      fuelType: data.fuelType,
      odometer: data.odometer,
      isDefault: !hasExisting,
      archived: false,
    };
    setVehicles((prev) => [...prev, newVeh]);
    showToast('success', `${newVeh.make} ${newVeh.model} (${plate}) added.`);
    return { ok: true, message: 'Vehicle added.', id: newVeh.id };
  };

  const setDefaultVehicle = (vehicleId: string) => {
    const target = vehicles.find((v) => v.id === vehicleId);
    if (!target) return;
    setVehicles((prev) =>
      prev.map((v) =>
        v.customerId === target.customerId ? { ...v, isDefault: v.id === vehicleId } : v
      )
    );
    showToast('info', `${target.make} ${target.model} set as default vehicle.`);
  };

  const createBooking: VsmsContextValue['createBooking'] = (data) => {
    const net = guardOnline();
    if (net) return net;
    const writable = guardGarageWritable(data.garageId);
    if (writable) return writable;
    if (!data.vehicleId || data.serviceIds.length === 0 || !data.date || !data.slotTime) {
      return { ok: false, message: 'Select a vehicle, at least one service, date, and slot.' };
    }
    const g = garages.find((x) => x.id === data.garageId)!;
    if (g.holidays.includes(data.date)) {
      return { ok: false, message: 'Selected date is a garage holiday. Choose another date.' };
    }
    const existingForVehicle = bookings.some(
      (b) =>
        b.vehicleId === data.vehicleId &&
        b.date === data.date &&
        b.slotTime === data.slotTime &&
        b.status === 'Confirmed'
    );
    if (existingForVehicle) {
      return { ok: false, message: 'This vehicle already has an active booking for that slot.' };
    }
    const slotUsed = bookings.filter(
      (b) =>
        b.garageId === data.garageId &&
        b.date === data.date &&
        b.slotTime === data.slotTime &&
        b.status !== 'Cancelled' &&
        b.status !== 'No-show'
    ).length;
    if (slotUsed >= g.baysCapacity) {
      return { ok: false, message: 'Slot no longer available. Please choose an alternative slot.' };
    }
    const bookingCode = `BKG-${2095 + bookings.length}`;
    const newBkg: Booking = {
      id: `bkg-${Date.now()}`,
      bookingCode,
      garageId: data.garageId,
      customerId: data.customerId,
      vehicleId: data.vehicleId,
      serviceIds: data.serviceIds,
      date: data.date,
      slotTime: data.slotTime,
      notes: data.notes.slice(0, 500),
      source: data.source,
      status: 'Confirmed',
      createdAt: `${todayDisplay()}, ${nowIstLabel()}`,
    };
    setBookings((prev) => [newBkg, ...prev]);
    const custUser = users.find((u) => u.customerId === data.customerId);
    if (custUser) {
      pushNotification(
        custUser.id,
        `Booking confirmed (${bookingCode})`,
        `${g.name} • ${data.date} at ${data.slotTime}`,
        'email',
        g.id
      );
    }
    showToast('success', `Booking ${bookingCode} confirmed for ${data.slotTime}.`);
    return { ok: true, message: `Booking ${bookingCode} confirmed.`, id: newBkg.id };
  };

  const rescheduleBooking = (
    bookingId: string,
    newDate: string,
    newSlot: string,
    adminOverrideReason?: string
  ): ActionResult => {
    const net = guardOnline();
    if (net) return net;
    const b = bookings.find((x) => x.id === bookingId);
    if (!b) return { ok: false, message: 'Booking not found.' };
    const writable = guardGarageWritable(b.garageId);
    if (writable) return writable;
    if (b.status !== 'Confirmed') {
      return { ok: false, message: 'Only Confirmed bookings can be rescheduled.' };
    }
    const g = garages.find((x) => x.id === b.garageId)!;
    if (g.holidays.includes(newDate)) {
      return { ok: false, message: 'Cannot reschedule onto a garage holiday.' };
    }
    const doubleBooked = bookings.some(
      (x) =>
        x.id !== bookingId &&
        x.vehicleId === b.vehicleId &&
        x.date === newDate &&
        x.slotTime === newSlot &&
        x.status === 'Confirmed'
    );
    if (doubleBooked) {
      return { ok: false, message: 'This vehicle already has another confirmed booking in that slot.' };
    }
    const slotUsed = bookings.filter(
      (x) =>
        x.id !== bookingId &&
        x.garageId === b.garageId &&
        x.date === newDate &&
        x.slotTime === newSlot &&
        x.status !== 'Cancelled' &&
        x.status !== 'No-show'
    ).length;
    if (slotUsed >= g.baysCapacity) {
      return { ok: false, message: 'Selected slot is at full capacity.' };
    }
    setBookings((prev) =>
      prev.map((x) => (x.id === bookingId ? { ...x, date: newDate, slotTime: newSlot } : x))
    );
    if (adminOverrideReason) {
      appendAudit('Booking rescheduled', 'Booking', b.bookingCode, `${newDate} ${newSlot}`, adminOverrideReason, b.garageId);
    }
    showToast('success', `Booking ${b.bookingCode} moved to ${newDate} • ${newSlot}.`);
    return { ok: true, message: 'Booking rescheduled.' };
  };

  const cancelBooking = (bookingId: string, reason: string): ActionResult => {
    const net = guardOnline();
    if (net) return net;
    if (!reason.trim()) return { ok: false, message: 'Cancellation reason is required.' };
    const b = bookings.find((x) => x.id === bookingId);
    if (!b) return { ok: false, message: 'Booking not found.' };
    if (b.status === 'Cancelled') return { ok: true, message: 'Already cancelled.' };
    if (b.status === 'Checked-in' || b.status === 'Completed') {
      return { ok: false, message: 'Cannot cancel a booking after vehicle check-in.' };
    }
    setBookings((prev) =>
      prev.map((x) => (x.id === bookingId ? { ...x, status: 'Cancelled' as BookingStatus, cancelReason: reason } : x))
    );
    appendAudit('Booking cancelled', 'Booking', b.bookingCode, `Cancelled by ${currentUser.name}`, reason, b.garageId);
    showToast('info', `Booking ${b.bookingCode} cancelled.`);
    return { ok: true, message: 'Booking cancelled.' };
  };

  const markBookingNoShow = (bookingId: string, reason?: string): ActionResult => {
    const net = guardOnline();
    if (net) return net;
    if (currentUser.role !== 'admin') {
      return { ok: false, message: 'Only Garage Admin can mark a booking as No-show.' };
    }
    const b = bookings.find((x) => x.id === bookingId);
    if (!b) return { ok: false, message: 'Booking not found.' };
    if (b.status !== 'Confirmed') {
      return { ok: false, message: 'Only Confirmed bookings can be marked No-show.' };
    }
    const note = reason?.trim() || 'Customer did not arrive within grace window';
    setBookings((prev) =>
      prev.map((x) => (x.id === bookingId ? { ...x, status: 'No-show' as BookingStatus, cancelReason: note } : x))
    );
    appendAudit('Booking marked No-show', 'Booking', b.bookingCode, `${b.date} ${b.slotTime}`, note, b.garageId);
    showToast('info', `Booking ${b.bookingCode} marked No-show; bay slot released.`);
    return { ok: true, message: 'Booking marked No-show.' };
  };

  const decideEstimate = (
    jobId: string,
    estimateId: string,
    decision: 'Approved' | 'Rejected',
    channel: 'Portal' | 'Phone' | 'In-person',
    actorNameOverride?: string
  ): ActionResult => {
    const net = guardOnline();
    if (net) return net;
    const job = jobs.find((j) => j.id === jobId);
    if (!job) return { ok: false, message: 'Job card not found.' };
    const est = job.estimates.find((e) => e.id === estimateId);
    if (!est) return { ok: false, message: 'Estimate not found.' };

    const decider = actorNameOverride || currentUser.name;
    const timeLabel = nowIstLabel();

    setJobs((prev) =>
      prev.map((j) => {
        if (j.id !== jobId) return j;
        const updatedEstimates: EstimateRequest[] = j.estimates.map((e) =>
          e.id === estimateId
            ? {
                ...e,
                status: decision,
                decidedBy: decider,
                decisionChannel: channel,
                decidedAt: timeLabel,
                items: e.items.map((it) => ({ ...it, approved: decision === 'Approved' })),
              }
            : e
        );
        const approvedExtraLines =
          decision === 'Approved'
            ? est.items.map((it) => ({ ...it, approved: true }))
            : [];
        const nextStatus: JobStatus = decision === 'Approved' ? 'In Progress' : 'Inspection';
        return {
          ...j,
          status: nextStatus,
          estimates: updatedEstimates,
          lines: [...j.lines, ...approvedExtraLines],
          version: j.version + 1,
          statusHistory: [
            ...j.statusHistory,
            {
              id: `sh-${Date.now()}`,
              fromStatus: j.status,
              toStatus: nextStatus,
              actorName: decider,
              actorRole: currentUser.role,
              timestamp: timeLabel,
              note:
                decision === 'Approved'
                  ? `Estimate "${est.title}" approved via ${channel}`
                  : `Estimate "${est.title}" rejected via ${channel}; returned for Admin action`,
            },
          ],
        };
      })
    );

    if (decision === 'Approved') {
      // Deduct stock for any approved part lines in the estimate
      est.items.forEach((it) => {
        if (it.type === 'part' && it.refId) {
          setParts((prevParts) =>
            prevParts.map((p) => {
              if (p.id !== it.refId) return p;
              const nextStock = Math.max(0, p.stock - it.qty);
              setStockMovements((prevSm) => [
                {
                  id: `sm-${Date.now()}-${Math.random()}`,
                  garageId: job.garageId,
                  partId: p.id,
                  type: 'job_use',
                  qtyDelta: -it.qty,
                  balanceAfter: nextStock,
                  reason: `Approved estimate on ${job.jobNumber}`,
                  jobNumber: job.jobNumber,
                  actorName: decider,
                  timestamp: `${todayDisplay()}, ${timeLabel}`,
                },
                ...prevSm,
              ]);
              return { ...p, stock: nextStock };
            })
          );
        }
      });
    }

    if (channel !== 'Portal') {
      appendAudit(
        'Estimate approval recorded on behalf of customer',
        'JobCard',
        job.jobNumber,
        `${decision} (${est.title}) via ${channel} confirmed by ${decider}`,
        `Customer confirmed via ${channel}`,
        job.garageId
      );
    }

    showToast(
      decision === 'Approved' ? 'success' : 'info',
      decision === 'Approved'
        ? `Estimate approved on ${job.jobNumber}. Job resumed to In Progress.`
        : `Estimate rejected on ${job.jobNumber}. Returned to garage queue.`
    );
    return { ok: true, message: `Estimate ${decision.toLowerCase()}.` };
  };

  const updateCustomerPreferences = (
    customerId: string,
    prefs: { notifyReminders: boolean; notifyBookingAlerts: boolean }
  ) => {
    setCustomers((prev) =>
      prev.map((c) => (c.id === customerId ? { ...c, ...prefs } : c))
    );
    showToast('success', 'Notification preferences saved.');
  };

  const checkInJob: VsmsContextValue['checkInJob'] = (data) => {
    const net = guardOnline();
    if (net) return net;
    const writable = guardGarageWritable(data.garageId);
    if (writable) return writable;
    const veh = vehicles.find((v) => v.id === data.vehicleId);
    if (!veh) return { ok: false, message: 'Vehicle not found.' };
    if (data.odometer < veh.odometer && !data.odometerOverrideReason?.trim()) {
      return {
        ok: false,
        message: `Odometer (${data.odometer} km) is lower than last recorded (${veh.odometer} km). Enter Admin override reason.`,
      };
    }

    const bkg = data.bookingId ? bookings.find((b) => b.id === data.bookingId) : undefined;
    const initialLines: JobLineItem[] = bkg
      ? bkg.serviceIds
          .map((sid) => services.find((s) => s.id === sid))
          .filter((s): s is ServiceType => Boolean(s))
          .map((s) => ({
            id: `jl-${Date.now()}-${s.id}`,
            type: 'service',
            refId: s.id,
            description: s.name,
            qty: 1,
            unitPrice: s.basePrice,
            taxRate: s.taxRate,
            approved: true,
          }))
      : [];

    const jobNumber = `JOB-${1045 + jobs.length}`;
    const timeLabel = nowIstLabel();
    const newJob: JobCard = {
      id: `job-${Date.now()}`,
      jobNumber,
      garageId: data.garageId,
      bookingId: data.bookingId,
      customerId: data.customerId,
      vehicleId: data.vehicleId,
      mechanicId: data.mechanicId || undefined,
      odometer: data.odometer,
      fuelLevel: data.fuelLevel,
      customerIssues: data.customerIssues || 'Routine service check-in',
      damageNotes: data.damageNotes || 'None noted',
      expectedDelivery: data.expectedDelivery || 'Today, 06:00 PM IST',
      status: 'Checked-in',
      lines: initialLines,
      estimates: [],
      statusHistory: [
        {
          id: `sh-${Date.now()}`,
          toStatus: 'Checked-in',
          actorName: currentUser.name,
          actorRole: currentUser.role,
          timestamp: timeLabel,
          note: `Odometer ${data.odometer.toLocaleString('en-IN')} km${data.odometerOverrideReason ? ` (Override: ${data.odometerOverrideReason})` : ''}`,
        },
      ],
      mechanicNotes: '',
      version: 1,
      createdAt: `${todayDisplay()}, ${timeLabel}`,
    };

    setJobs((prev) => [newJob, ...prev]);
    setVehicles((prev) => prev.map((v) => (v.id === data.vehicleId ? { ...v, odometer: data.odometer } : v)));
    if (data.bookingId) {
      setBookings((prev) =>
        prev.map((b) => (b.id === data.bookingId ? { ...b, status: 'Checked-in' as BookingStatus } : b))
      );
    }
    if (data.odometerOverrideReason) {
      appendAudit('Odometer override on check-in', 'JobCard', jobNumber, `Set ${data.odometer} km (was ${veh.odometer} km)`, data.odometerOverrideReason, data.garageId);
    }
    if (data.mechanicId) {
      pushNotification(data.mechanicId, `New job assigned: ${jobNumber}`, `${veh.make} ${veh.model} (${veh.registrationNumber})`, 'in-app', data.garageId);
    }
    showToast('success', `Checked in ${veh.registrationNumber} as ${jobNumber}.`);
    return { ok: true, message: `Job ${jobNumber} created.`, id: newJob.id };
  };

  const assignMechanic = (jobId: string, mechanicId: string): ActionResult => {
    const net = guardOnline();
    if (net) return net;
    const job = jobs.find((j) => j.id === jobId);
    const mech = users.find((u) => u.id === mechanicId && u.role === 'mechanic' && u.status === 'Active');
    if (!job || !mech) return { ok: false, message: 'Active mechanic required.' };
    if (mech.garageId !== job.garageId) {
      return { ok: false, message: 'Cross-garage mechanic assignment prohibited.' };
    }
    setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, mechanicId, version: j.version + 1 } : j)));
    pushNotification(mech.id, `Assigned to ${job.jobNumber}`, `Vehicle job ${job.jobNumber} assigned to you.`, 'in-app', job.garageId);
    appendAudit('Mechanic assigned', 'JobCard', job.jobNumber, `Assigned to ${mech.name}`, undefined, job.garageId);
    showToast('success', `${job.jobNumber} assigned to ${mech.name}.`);
    return { ok: true, message: 'Mechanic assigned.' };
  };

  const transitionJobStatus = (
    jobId: string,
    nextStatus: JobStatus,
    note?: string,
    overrideReason?: string
  ): ActionResult => {
    const net = guardOnline();
    if (net) return net;
    const job = jobs.find((j) => j.id === jobId);
    if (!job) return { ok: false, message: 'Job not found.' };
    if (nextStatus === 'Delivered' && currentUser.role !== 'admin') {
      return { ok: false, message: 'Only Garage Admin can mark a job Delivered.' };
    }
    const allowed = JOB_TRANSITIONS[job.status];
    if (!allowed.includes(nextStatus)) {
      return {
        ok: false,
        message: `Invalid transition from ${job.status} to ${nextStatus}. Allowed: ${allowed.join(', ') || 'None'}.`,
      };
    }

    // Delivery billing rule FR-PAY-07
    if (nextStatus === 'Delivered') {
      const inv = invoices.find((i) => i.jobId === jobId && i.status === 'Issued');
      if (!inv) {
        return { ok: false, message: 'Generate and issue an invoice before marking the job Delivered.' };
      }
      if (inv.paymentStatus !== 'Paid' && !overrideReason?.trim()) {
        return {
          ok: false,
          message: `Invoice ${inv.invoiceNumber} is ${inv.paymentStatus}. Record full payment or enter an Admin override reason.`,
        };
      }
      if (inv.paymentStatus !== 'Paid' && overrideReason?.trim()) {
        appendAudit(
          'Delivered with unpaid balance override',
          'JobCard',
          job.jobNumber,
          `Marked Delivered with invoice ${inv.invoiceNumber} (${inv.paymentStatus})`,
          overrideReason,
          job.garageId
        );
      }
    }

    const timeLabel = nowIstLabel();
    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? {
              ...j,
              status: nextStatus,
              version: j.version + 1,
              deliveredAt: nextStatus === 'Delivered' ? `${todayDisplay()}, ${timeLabel}` : j.deliveredAt,
              statusHistory: [
                ...j.statusHistory,
                {
                  id: `sh-${Date.now()}`,
                  fromStatus: j.status,
                  toStatus: nextStatus,
                  actorName: currentUser.name,
                  actorRole: currentUser.role,
                  timestamp: timeLabel,
                  note,
                },
              ],
            }
          : j
      )
    );

    if (nextStatus === 'Delivered') {
      // Update vehicle lastServiceDate & nextServiceDueDate (FR-HIST-03)
      setVehicles((prev) =>
        prev.map((v) =>
          v.id === job.vehicleId
            ? { ...v, lastServiceDate: todayDisplay(), nextServiceDueDate: '03 Apr 2027' }
            : v
        )
      );
      if (job.bookingId) {
        setBookings((prev) =>
          prev.map((b) => (b.id === job.bookingId ? { ...b, status: 'Completed' as BookingStatus } : b))
        );
      }
    }

    const custUser = users.find((u) => u.customerId === job.customerId);
    if (custUser && (nextStatus === 'Ready for Delivery' || nextStatus === 'Delivered')) {
      pushNotification(
        custUser.id,
        `${job.jobNumber} is ${nextStatus}`,
        `Your vehicle status updated to ${nextStatus}.`,
        'email',
        job.garageId
      );
    }

    appendAudit('Job status change', 'JobCard', job.jobNumber, `${job.status} -> ${nextStatus}`, overrideReason, job.garageId);
    showToast('success', `${job.jobNumber} moved to ${nextStatus}.`);
    return { ok: true, message: `Status updated to ${nextStatus}.` };
  };

  const updateJobNotes = (jobId: string, notes: string): ActionResult => {
    const net = guardOnline();
    if (net) return net;
    setJobs((prev) =>
      prev.map((j) => (j.id === jobId ? { ...j, mechanicNotes: notes.slice(0, 1000), version: j.version + 1 } : j))
    );
    showToast('success', 'Mechanic notes saved.');
    return { ok: true, message: 'Notes saved.' };
  };

  const addJobLine: VsmsContextValue['addJobLine'] = (jobId, line, overrideStockReason) => {
    const net = guardOnline();
    if (net) return net;
    const job = jobs.find((j) => j.id === jobId);
    if (!job) return { ok: false, message: 'Job not found.' };
    if (invoices.some((i) => i.jobId === jobId && i.status === 'Issued')) {
      return { ok: false, message: 'Lines cannot be modified after invoice is issued.' };
    }
    if (line.qty <= 0) return { ok: false, message: 'Quantity must be greater than zero.' };

    let backordered = false;
    if (line.type === 'part' && line.refId) {
      const part = parts.find((p) => p.id === line.refId);
      if (!part) return { ok: false, message: 'Part not found.' };
      if (part.stock < line.qty) {
        if (currentUser.role !== 'admin' || !overrideStockReason?.trim()) {
          return {
            ok: false,
            message: `Insufficient stock for ${part.name} (available: ${part.stock}). ${
              currentUser.role === 'admin' ? 'Provide an override reason or set Awaiting Parts.' : 'Flag as Awaiting Parts.'
            }`,
          };
        }
        backordered = true;
      }
      const nextBalance = Math.max(0, part.stock - line.qty);
      setParts((prev) => prev.map((p) => (p.id === part.id ? { ...p, stock: nextBalance } : p)));
      setStockMovements((prev) => [
        {
          id: `sm-${Date.now()}`,
          garageId: job.garageId,
          partId: part.id,
          type: 'job_use',
          qtyDelta: -line.qty,
          balanceAfter: nextBalance,
          reason: backordered ? `Backorder override: ${overrideStockReason}` : `Added to ${job.jobNumber}`,
          jobNumber: job.jobNumber,
          actorName: currentUser.name,
          timestamp: `${todayDisplay()}, ${nowIstLabel()}`,
        },
        ...prev,
      ]);
      if (backordered) {
        appendAudit('Negative-stock override', 'Part', part.sku, `Added ${line.qty} to ${job.jobNumber} despite stock ${part.stock}`, overrideStockReason, job.garageId);
      }
    }

    const newLine: JobLineItem = {
      id: `jl-${Date.now()}`,
      ...line,
      approved: true,
      backordered,
    };
    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? {
              ...j,
              lines: [...j.lines, newLine],
              status: backordered ? 'Awaiting Parts' : j.status,
              version: j.version + 1,
            }
          : j
      )
    );
    showToast('success', `Added "${line.description}" to ${job.jobNumber}.`);
    return { ok: true, message: 'Line item added.' };
  };

  const removeJobLine = (jobId: string, lineId: string): ActionResult => {
    const net = guardOnline();
    if (net) return net;
    const job = jobs.find((j) => j.id === jobId);
    if (!job) return { ok: false, message: 'Job not found.' };
    if (invoices.some((i) => i.jobId === jobId && i.status === 'Issued')) {
      return { ok: false, message: 'Cannot remove lines after invoice is issued.' };
    }
    const line = job.lines.find((l) => l.id === lineId);
    if (!line) return { ok: false, message: 'Line not found.' };

    if (line.type === 'part' && line.refId) {
      const part = parts.find((p) => p.id === line.refId);
      if (part) {
        const nextStock = part.stock + line.qty;
        setParts((prev) => prev.map((p) => (p.id === part.id ? { ...p, stock: nextStock } : p)));
        setStockMovements((prev) => [
          {
            id: `sm-${Date.now()}`,
            garageId: job.garageId,
            partId: part.id,
            type: 'return',
            qtyDelta: line.qty,
            balanceAfter: nextStock,
            reason: `Removed from ${job.jobNumber}`,
            jobNumber: job.jobNumber,
            actorName: currentUser.name,
            timestamp: `${todayDisplay()}, ${nowIstLabel()}`,
          },
          ...prev,
        ]);
      }
    }
    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId ? { ...j, lines: j.lines.filter((l) => l.id !== lineId), version: j.version + 1 } : j
      )
    );
    showToast('info', 'Line removed and stock restored.');
    return { ok: true, message: 'Line removed.' };
  };

  const createEstimateRequest: VsmsContextValue['createEstimateRequest'] = (jobId, title, notes, items) => {
    const net = guardOnline();
    if (net) return net;
    const job = jobs.find((j) => j.id === jobId);
    if (!job) return { ok: false, message: 'Job not found.' };
    if (!title.trim() || items.length === 0) {
      return { ok: false, message: 'Estimate title and at least one line item are required.' };
    }
    const timeLabel = nowIstLabel();
    const est: EstimateRequest = {
      id: `est-${Date.now()}`,
      title: title.trim(),
      notes: notes.trim(),
      requestedBy: currentUser.name,
      requestedAt: timeLabel,
      status: 'Sent',
      items: items.map((it, idx) => ({
        id: `est-it-${Date.now()}-${idx}`,
        ...it,
        approved: false,
      })),
    };

    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? {
              ...j,
              status: 'Awaiting Approval',
              estimates: [est, ...j.estimates],
              version: j.version + 1,
              statusHistory: [
                ...j.statusHistory,
                {
                  id: `sh-${Date.now()}`,
                  fromStatus: j.status,
                  toStatus: 'Awaiting Approval',
                  actorName: currentUser.name,
                  actorRole: currentUser.role,
                  timestamp: timeLabel,
                  note: `Estimate sent: ${title}`,
                },
              ],
            }
          : j
      )
    );
    const custUser = users.find((u) => u.customerId === job.customerId);
    if (custUser) {
      pushNotification(
        custUser.id,
        `Estimate approval needed (${job.jobNumber})`,
        `${title} • Tap Live Tracking to approve or reject.`,
        'email',
        job.garageId
      );
    }
    showToast('success', `Estimate "${title}" sent to customer for approval.`);
    return { ok: true, message: 'Estimate sent.' };
  };

  const holdOrCancelJob = (jobId: string, mode: 'hold' | 'cancel', reason: string): ActionResult => {
    const net = guardOnline();
    if (net) return net;
    if (!reason.trim()) return { ok: false, message: 'Reason is required.' };
    const job = jobs.find((j) => j.id === jobId);
    if (!job) return { ok: false, message: 'Job not found.' };
    if (job.status === 'Delivered') return { ok: false, message: 'Delivered jobs cannot be cancelled.' };

    if (mode === 'cancel') {
      // Restore parts stock
      job.lines
        .filter((l) => l.type === 'part' && l.refId)
        .forEach((l) => {
          setParts((prev) =>
            prev.map((p) => {
              if (p.id !== l.refId) return p;
              const nextStock = p.stock + l.qty;
              setStockMovements((prevSm) => [
                {
                  id: `sm-${Date.now()}-${Math.random()}`,
                  garageId: job.garageId,
                  partId: p.id,
                  type: 'return',
                  qtyDelta: l.qty,
                  balanceAfter: nextStock,
                  reason: `Job ${job.jobNumber} cancelled`,
                  jobNumber: job.jobNumber,
                  actorName: currentUser.name,
                  timestamp: `${todayDisplay()}, ${nowIstLabel()}`,
                },
                ...prevSm,
              ]);
              return { ...p, stock: nextStock };
            })
          );
        });
    }

    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? {
              ...j,
              status: mode === 'cancel' ? 'Cancelled' : j.status,
              onHold: mode === 'hold' ? !j.onHold : false,
              holdReason: mode === 'hold' ? reason : j.holdReason,
              cancelReason: mode === 'cancel' ? reason : j.cancelReason,
              version: j.version + 1,
            }
          : j
      )
    );
    appendAudit(mode === 'cancel' ? 'Job cancelled' : 'Job hold toggled', 'JobCard', job.jobNumber, reason, reason, job.garageId);
    showToast('info', mode === 'cancel' ? `${job.jobNumber} cancelled & reserved parts returned.` : `${job.jobNumber} hold updated.`);
    return { ok: true, message: 'Updated.' };
  };

  const createPart: VsmsContextValue['createPart'] = (data) => {
    const net = guardOnline();
    if (net) return net;
    if (!data.sku.trim() || !data.name.trim()) {
      return { ok: false, message: 'SKU and Part Name are required.' };
    }
    if (parts.some((p) => p.garageId === activeGarage.id && p.sku.toLowerCase() === data.sku.trim().toLowerCase())) {
      return { ok: false, message: `SKU ${data.sku} already exists in this garage.` };
    }
    const newPart: PartItem = {
      ...data,
      id: `prt-${Date.now()}`,
      garageId: activeGarage.id,
      sku: data.sku.trim().toUpperCase(),
      active: true,
    };
    setParts((prev) => [newPart, ...prev]);
    setStockMovements((prev) => [
      {
        id: `sm-${Date.now()}`,
        garageId: activeGarage.id,
        partId: newPart.id,
        type: 'receipt',
        qtyDelta: newPart.stock,
        balanceAfter: newPart.stock,
        reason: 'Opening stock on part creation',
        actorName: currentUser.name,
        timestamp: `${todayDisplay()}, ${nowIstLabel()}`,
      },
      ...prev,
    ]);
    showToast('success', `Part ${newPart.sku} (${newPart.name}) added.`);
    return { ok: true, message: 'Part created.' };
  };

  const adjustPartStock = (partId: string, type: 'receipt' | 'correction', qtyDelta: number, reason: string): ActionResult => {
    const net = guardOnline();
    if (net) return net;
    if (!reason.trim()) return { ok: false, message: 'Reason is mandatory for stock adjustments.' };
    const part = parts.find((p) => p.id === partId);
    if (!part) return { ok: false, message: 'Part not found.' };
    const nextBalance = part.stock + qtyDelta;
    if (nextBalance < 0) {
      return { ok: false, message: 'Stock correction cannot take stock below zero.' };
    }
    setParts((prev) => prev.map((p) => (p.id === partId ? { ...p, stock: nextBalance } : p)));
    setStockMovements((prev) => [
      {
        id: `sm-${Date.now()}`,
        garageId: part.garageId,
        partId,
        type,
        qtyDelta,
        balanceAfter: nextBalance,
        reason,
        actorName: currentUser.name,
        timestamp: `${todayDisplay()}, ${nowIstLabel()}`,
      },
      ...prev,
    ]);
    if (type === 'correction') {
      appendAudit('Stock correction', 'Part', part.sku, `Delta ${qtyDelta}, new balance ${nextBalance}`, reason, part.garageId);
    }
    showToast('success', `${part.name} stock updated to ${nextBalance} ${part.unit}.`);
    return { ok: true, message: 'Stock updated.' };
  };

  const createCustomerAdmin = (data: { name: string; mobile: string; email: string; address: string }): ActionResult => {
    const net = guardOnline();
    if (net) return net;
    if (!data.name.trim() || !data.mobile.trim()) {
      return { ok: false, message: 'Name and mobile number are required.' };
    }
    const existing = customers.find((c) => c.mobile.replace(/\s+/g, '') === data.mobile.replace(/\s+/g, ''));
    if (existing) {
      return { ok: false, message: `Existing customer found: ${existing.name} (${existing.mobile}).`, id: existing.id };
    }
    const newCust: CustomerProfile = {
      id: `cust-${Date.now()}`,
      name: data.name.trim(),
      mobile: data.mobile.trim(),
      email: data.email.trim(),
      address: data.address.trim() || 'Pune',
      verified: false,
      internalNotesByGarage: {},
      notifyReminders: true,
      notifyBookingAlerts: true,
    };
    setCustomers((prev) => [newCust, ...prev]);
    showToast('success', `Customer ${newCust.name} added.`);
    return { ok: true, message: 'Customer created.', id: newCust.id };
  };

  const updateCustomerNotes = (customerId: string, note: string) => {
    setCustomers((prev) =>
      prev.map((c) =>
        c.id === customerId
          ? { ...c, internalNotesByGarage: { ...c.internalNotesByGarage, [activeGarage.id]: note } }
          : c
      )
    );
    showToast('success', 'Internal staff note saved.');
  };

  const saveServiceType = (data: Omit<ServiceType, 'id' | 'garageId'>, existingId?: string): ActionResult => {
    if (!data.name.trim() || data.basePrice < 0) {
      return { ok: false, message: 'Valid service name and non-negative price required.' };
    }
    if (existingId) {
      const old = services.find((s) => s.id === existingId);
      setServices((prev) => prev.map((s) => (s.id === existingId ? { ...s, ...data } : s)));
      if (old && old.basePrice !== data.basePrice) {
        appendAudit('Service price change', 'ServiceType', data.name, `₹${old.basePrice} -> ₹${data.basePrice}`, undefined, activeGarage.id);
      }
      showToast('success', `${data.name} updated for new bookings.`);
      return { ok: true, message: 'Service updated.' };
    }
    const duplicate = services.some(
      (s) =>
        s.garageId === activeGarage.id &&
        s.name.toLowerCase() === data.name.trim().toLowerCase() &&
        s.vehicleType === data.vehicleType
    );
    if (duplicate) {
      return { ok: false, message: 'Duplicate service name for this vehicle type.' };
    }
    const created: ServiceType = { ...data, id: `svc-${Date.now()}`, garageId: activeGarage.id };
    setServices((prev) => [created, ...prev]);
    showToast('success', `Service "${created.name}" added to catalogue.`);
    return { ok: true, message: 'Service created.' };
  };

  const toggleServiceActive = (serviceId: string): ActionResult => {
    const net = guardOnline();
    if (net) return net;
    setServices((prev) => prev.map((s) => (s.id === serviceId ? { ...s, active: !s.active } : s)));
    showToast('info', 'Service catalogue visibility updated.');
    return { ok: true, message: 'Service visibility updated.' };
  };

  const generateInvoice = (jobId: string, discountAmount: number, discountReason?: string): ActionResult => {
    const net = guardOnline();
    if (net) return net;
    const job = jobs.find((j) => j.id === jobId);
    if (!job) return { ok: false, message: 'Job card not found.' };
    const existing = invoices.find((i) => i.jobId === jobId && i.status === 'Issued');
    if (existing) {
      return { ok: true, message: `Invoice ${existing.invoiceNumber} already exists.`, id: existing.id };
    }
    if (job.lines.length === 0) {
      return { ok: false, message: 'Cannot generate an invoice for a job with zero line items.' };
    }
    if (job.estimates.some((e) => e.status === 'Sent')) {
      return { ok: false, message: 'Resolve pending customer estimates before generating invoice.' };
    }

    const subtotal = Number(
      job.lines.reduce((acc, l) => acc + l.qty * l.unitPrice, 0).toFixed(2)
    );
    const taxTotal = Number(
      job.lines.reduce((acc, l) => acc + l.qty * l.unitPrice * (l.taxRate / 100), 0).toFixed(2)
    );
    if (discountAmount > 0 && !discountReason?.trim()) {
      return { ok: false, message: 'Discount reason is required (FR-BILL-03).' };
    }
    if (discountAmount > subtotal + taxTotal) {
      return { ok: false, message: 'Discount cannot exceed invoice total.' };
    }
    const grandTotal = Number(Math.max(0, subtotal + taxTotal - discountAmount).toFixed(2));
    const garage = garages.find((g) => g.id === job.garageId)!;
    const seq = 848 + invoices.filter((i) => i.garageId === job.garageId).length;
    const invoiceNumber = `${garage.invoicePrefix}${String(seq).padStart(4, '0')}`;

    const inv: Invoice = {
      id: `inv-${Date.now()}`,
      invoiceNumber,
      garageId: job.garageId,
      jobId: job.id,
      jobNumber: job.jobNumber,
      customerId: job.customerId,
      vehicleId: job.vehicleId,
      linesSnapshot: job.lines.map((l) => ({ ...l })),
      subtotal,
      taxTotal,
      discountAmount,
      discountReason: discountReason?.trim(),
      grandTotal,
      status: 'Issued',
      paymentStatus: grandTotal === 0 ? 'Paid' : 'Unpaid',
      issuedAt: `${todayDisplay()}, ${nowIstLabel()}`,
      issuedBy: currentUser.name,
    };

    setInvoices((prev) => [inv, ...prev]);
    if (discountAmount > 0) {
      appendAudit('Discount applied to invoice', 'Invoice', invoiceNumber, `₹${discountAmount.toFixed(2)} discount`, discountReason, job.garageId);
    }
    const custUser = users.find((u) => u.customerId === job.customerId);
    if (custUser) {
      pushNotification(
        custUser.id,
        `Invoice ${invoiceNumber} issued`,
        `Total ₹${grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })} for ${job.jobNumber}.`,
        'email',
        job.garageId
      );
    }
    showToast('success', `Invoice ${invoiceNumber} issued (₹${grandTotal.toLocaleString('en-IN')}).`);
    return { ok: true, message: 'Invoice generated.', id: inv.id };
  };

  const cancelInvoice = (invoiceId: string, reason: string): ActionResult => {
    const net = guardOnline();
    if (net) return net;
    if (!reason.trim()) return { ok: false, message: 'Cancellation reason is mandatory.' };
    const inv = invoices.find((i) => i.id === invoiceId);
    if (!inv) return { ok: false, message: 'Invoice not found.' };
    const cnRef = `CN-${inv.invoiceNumber}`;
    setInvoices((prev) =>
      prev.map((i) =>
        i.id === invoiceId ? { ...i, status: 'Cancelled', cancelReason: reason, creditNoteRef: cnRef } : i
      )
    );
    appendAudit('Invoice cancelled / Credit note issued', 'Invoice', inv.invoiceNumber, `Issued ${cnRef}`, reason, inv.garageId);
    showToast('info', `Invoice ${inv.invoiceNumber} cancelled (${cnRef}).`);
    return { ok: true, message: 'Invoice cancelled.' };
  };

  const recordPayment: VsmsContextValue['recordPayment'] = ({ invoiceId, amount, mode, reference }) => {
    const net = guardOnline();
    if (net) return net;
    const inv = invoices.find((i) => i.id === invoiceId);
    if (!inv) return { ok: false, message: 'Invoice not found.' };
    if (inv.status === 'Cancelled') return { ok: false, message: 'Cannot record payment against a cancelled invoice.' };
    if (amount <= 0) return { ok: false, message: 'Payment amount must be greater than zero.' };
    if (mode !== 'Cash' && !reference.trim()) {
      return { ok: false, message: `Reference ID is required for ${mode} payments.` };
    }

    const paidSoFar = payments
      .filter((p) => p.invoiceId === invoiceId)
      .reduce((acc, p) => acc + p.amount, 0);
    const outstanding = Number((inv.grandTotal - paidSoFar).toFixed(2));
    if (amount > outstanding + 0.01) {
      return { ok: false, message: `Amount exceeds outstanding balance of ₹${outstanding.toFixed(2)}.` };
    }

    const rec: PaymentRecord = {
      id: `pay-${Date.now()}`,
      garageId: inv.garageId,
      invoiceId: inv.id,
      invoiceNumber: inv.invoiceNumber,
      amount: Number(amount.toFixed(2)),
      mode,
      reference: reference.trim() || 'CASH-COUNTER',
      date: `${todayDisplay()}, ${nowIstLabel()}`,
      recordedBy: currentUser.name,
    };

    const newPaidTotal = Number((paidSoFar + rec.amount).toFixed(2));
    const nextStatus = newPaidTotal >= inv.grandTotal - 0.01 ? 'Paid' : 'Partially Paid';

    setPayments((prev) => [rec, ...prev]);
    setInvoices((prev) => prev.map((i) => (i.id === invoiceId ? { ...i, paymentStatus: nextStatus } : i)));
    appendAudit('Payment recorded', 'Payment', rec.id, `₹${rec.amount.toFixed(2)} via ${mode} on ${inv.invoiceNumber}`, undefined, inv.garageId);
    showToast('success', `Recorded ₹${rec.amount.toLocaleString('en-IN')} (${mode}) on ${inv.invoiceNumber}.`);
    return { ok: true, message: 'Payment recorded.' };
  };

  const reversePayment = (paymentId: string, reason: string): ActionResult => {
    const net = guardOnline();
    if (net) return net;
    if (!reason.trim()) return { ok: false, message: 'Reversal reason is mandatory.' };
    const orig = payments.find((p) => p.id === paymentId);
    if (!orig || orig.reversed || orig.amount < 0) {
      return { ok: false, message: 'Payment already reversed or invalid.' };
    }
    const comp: PaymentRecord = {
      id: `pay-rev-${Date.now()}`,
      garageId: orig.garageId,
      invoiceId: orig.invoiceId,
      invoiceNumber: orig.invoiceNumber,
      amount: -orig.amount,
      mode: orig.mode,
      reference: `REV-${orig.reference}`,
      date: `${todayDisplay()}, ${nowIstLabel()}`,
      recordedBy: currentUser.name,
      compensatingForId: orig.id,
      reversalReason: reason,
    };
    const nextPayments = [
      comp,
      ...payments.map((p) => (p.id === paymentId ? { ...p, reversed: true, reversalReason: reason } : p)),
    ];
    setPayments(nextPayments);

    const inv = invoices.find((i) => i.id === orig.invoiceId);
    if (inv) {
      const paidSum = nextPayments
        .filter((p) => p.invoiceId === inv.id)
        .reduce((acc, p) => acc + p.amount, 0);
      const nextPayStatus = paidSum <= 0.01 ? 'Unpaid' : paidSum >= inv.grandTotal - 0.01 ? 'Paid' : 'Partially Paid';
      setInvoices((prev) => prev.map((i) => (i.id === inv.id ? { ...i, paymentStatus: nextPayStatus } : i)));
    }
    appendAudit('Payment reversed', 'Payment', orig.id, `Reversed ₹${orig.amount.toFixed(2)} on ${orig.invoiceNumber}`, reason, orig.garageId);
    showToast('info', `Payment reversed on ${orig.invoiceNumber}.`);
    return { ok: true, message: 'Payment reversed.' };
  };

  const inviteStaff = (data: { name: string; email: string; mobile: string; role: 'admin' | 'mechanic' }): ActionResult => {
    if (!data.name.trim() || !data.email.trim() || !data.mobile.trim()) {
      return { ok: false, message: 'Name, email, and mobile are required.' };
    }
    const initials = data.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() || '')
      .join('');
    const newStaff: UserAccount = {
      id: `usr-${Date.now()}`,
      name: data.name.trim(),
      email: data.email.trim(),
      mobile: data.mobile.trim(),
      role: data.role,
      garageId: activeGarage.id,
      status: 'Active',
      initials: initials || 'ST',
    };
    setUsers((prev) => [...prev, newStaff]);
    appendAudit('Staff invited', 'User', newStaff.id, `Added ${newStaff.name} as ${newStaff.role}`, undefined, activeGarage.id);
    showToast('success', `Staff invite activated for ${newStaff.name} (${newStaff.role}).`);
    return { ok: true, message: 'Staff added.' };
  };

  const toggleStaffStatus = (userId: string): ActionResult => {
    const target = users.find((u) => u.id === userId);
    if (!target) return { ok: false, message: 'Staff member not found.' };
    if (target.role === 'admin' && target.status === 'Active') {
      const activeAdmins = users.filter((u) => u.garageId === target.garageId && u.role === 'admin' && u.status === 'Active');
      if (activeAdmins.length <= 1) {
        return { ok: false, message: 'Cannot deactivate the last active Garage Admin (FR-AUTH-07).' };
      }
    }
    const nextStatus = target.status === 'Active' ? 'Deactivated' : 'Active';
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, status: nextStatus } : u)));
    if (nextStatus === 'Deactivated' && target.role === 'mechanic') {
      // Unassign open jobs so they surface in Admin Unassigned list (Section 10 Edge Case)
      setJobs((prev) =>
        prev.map((j) =>
          j.mechanicId === userId && j.status !== 'Delivered' && j.status !== 'Cancelled'
            ? { ...j, mechanicId: undefined }
            : j
        )
      );
    }
    appendAudit('Staff status change', 'User', target.id, `${target.name}: ${target.status} -> ${nextStatus}`, 'Admin staff management action', target.garageId);
    showToast('info', `${target.name} is now ${nextStatus}.`);
    return { ok: true, message: 'Status updated.' };
  };

  const updateGarageSettings = (updates: Partial<Garage>): ActionResult => {
    setGarages((prev) => prev.map((g) => (g.id === activeGarage.id ? { ...g, ...updates } : g)));
    appendAudit('Garage settings updated', 'Garage', activeGarage.id, 'Updated profile, capacity, or tax settings', 'Admin settings update', activeGarage.id);
    showToast('success', 'Garage profile & settings saved.');
    return { ok: true, message: 'Settings saved.' };
  };

  const onboardGarage: VsmsContextValue['onboardGarage'] = (data) => {
    if (!data.name.trim() || !data.address.trim() || !data.ownerName.trim() || !data.ownerEmail.trim()) {
      return { ok: false, message: 'Garage name, address, owner name and email are required.' };
    }
    const dup = garages.some(
      (g) =>
        g.name.toLowerCase() === data.name.trim().toLowerCase() &&
        g.address.toLowerCase() === data.address.trim().toLowerCase()
    );
    if (dup) {
      return { ok: false, message: 'Duplicate garage detected with same name and address.' };
    }
    const gId = `garage-${Date.now()}`;
    const newGarage: Garage = {
      id: gId,
      name: data.name.trim(),
      city: data.city.trim() || 'Pune',
      address: data.address.trim(),
      contactNumber: data.contactNumber.trim(),
      ownerName: data.ownerName.trim(),
      subscriptionPlan: data.plan,
      subscriptionStatus: 'Trial',
      workingHours: '09:00 AM – 07:00 PM IST (Mon–Sat)',
      baysCapacity: 3,
      holidays: [],
      gstin: '',
      serviceTaxRate: 18,
      partsTaxRate: 18,
      invoicePrefix: `${data.name.slice(0, 3).toUpperCase()}-2026-`,
      invoiceFooter: `Thank you for visiting ${data.name.trim()}.`,
      upiId: '',
      createdAt: todayDisplay(),
    };
    const newAdmin: UserAccount = {
      id: `usr-${Date.now()}`,
      name: data.ownerName.trim(),
      email: data.ownerEmail.trim(),
      mobile: data.ownerMobile.trim(),
      role: 'admin',
      garageId: gId,
      status: 'Active',
      initials: data.ownerName.trim().slice(0, 2).toUpperCase(),
    };
    setGarages((prev) => [newGarage, ...prev]);
    setUsers((prev) => [...prev, newAdmin]);
    appendAudit('Garage onboarded', 'Garage', gId, `Created ${newGarage.name} (${data.plan} Trial) with admin ${newAdmin.name}`, 'Super Admin onboarding', undefined);
    showToast('success', `Onboarded ${newGarage.name} and invited ${newAdmin.name}.`);
    return { ok: true, message: 'Garage created.', id: gId };
  };

  const updateGarageSubscription = (
    garageId: string,
    plan: SubscriptionPlan,
    status: SubscriptionStatus,
    reason: string
  ): ActionResult => {
    if (!reason.trim()) return { ok: false, message: 'Reason is mandatory for subscription changes.' };
    const g = garages.find((x) => x.id === garageId);
    if (!g) return { ok: false, message: 'Garage not found.' };
    setGarages((prev) =>
      prev.map((x) => (x.id === garageId ? { ...x, subscriptionPlan: plan, subscriptionStatus: status } : x))
    );
    appendAudit(
      'Subscription status changed',
      'Garage',
      g.name,
      `${g.subscriptionStatus}/${g.subscriptionPlan} -> ${status}/${plan}`,
      reason,
      undefined
    );
    showToast('success', `${g.name} subscription updated to ${status} (${plan}).`);
    return { ok: true, message: 'Subscription updated.' };
  };

  const testCrossTenantAccess = (targetGarageId: string): ActionResult => {
    if (targetGarageId === activeGarage.id) {
      return { ok: true, message: `Authorized: record belongs to active tenant (${activeGarage.name}).` };
    }
    appendAudit(
      'Cross-tenant access attempt blocked (HTTP 403)',
      'TenantSecurity',
      targetGarageId,
      `Blocked ${currentUser.role} (${activeGarage.id}) from querying ${targetGarageId} repository`,
      'Automatic tenant-isolation repository check',
      activeGarage.id
    );
    return {
      ok: false,
      message: `HTTP 403 Forbidden: Tenant boundary blocked query for ${targetGarageId}. Security event logged to audit trail.`,
    };
  };

  const markNotificationsRead = () => {
    setNotifications((prev) =>
      prev.map((n) => (n.recipientUserId === currentUser.id ? { ...n, read: true } : n))
    );
  };

  return (
    <VsmsContext.Provider
      value={{
        currentUser,
        isAuthenticated,
        activeGarageId: activeGarage.id,
        activeGarage,
        offlineMode,
        setOfflineMode,
        setActiveGarageId,
        switchDemoUser,
        login,
        registerCustomer,
        verifyCustomerOtp,
        logout,
        garages,
        users,
        customers,
        vehicles,
        services,
        bookings,
        jobs,
        parts,
        stockMovements,
        invoices,
        payments,
        notifications,
        auditLogs,
        addVehicle,
        setDefaultVehicle,
        createBooking,
        rescheduleBooking,
        cancelBooking,
        markBookingNoShow,
        decideEstimate,
        updateCustomerPreferences,
        checkInJob,
        assignMechanic,
        transitionJobStatus,
        updateJobNotes,
        addJobLine,
        removeJobLine,
        createEstimateRequest,
        holdOrCancelJob,
        createPart,
        adjustPartStock,
        createCustomerAdmin,
        updateCustomerNotes,
        saveServiceType,
        toggleServiceActive,
        generateInvoice,
        cancelInvoice,
        recordPayment,
        reversePayment,
        inviteStaff,
        toggleStaffStatus,
        updateGarageSettings,
        onboardGarage,
        updateGarageSubscription,
        testCrossTenantAccess,
        markNotificationsRead,
        toast,
        dismissToast,
        showToast,
      }}
    >
      {children}
    </VsmsContext.Provider>
  );
}

export function useVsms() {
  const ctx = useContext(VsmsContext);
  if (!ctx) throw new Error('useVsms must be used inside VsmsProvider');
  return ctx;
}
