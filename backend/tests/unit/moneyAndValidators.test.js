import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateInvoiceTotals, roundInr } from '../../src/utils/money.js';
import { renderInvoicePdfBuffer } from '../../src/utils/pdfInvoice.js';
import {
  validateCreateInvoice,
  validateCreateVehicle,
  validatePartMovement,
  validateReasonRequired,
  validateRecordPayment,
  validateUpdateService,
  validateUpdateVehicle,
  validateWalkInCustomer,
} from '../../src/validators/schemas.js';
import { hasDangerousKeys, normalizePlate } from '../../src/utils/sanitize.js';

test('money calculations round to 2 decimals and compute subtotal + GST - discount', () => {
  assert.equal(roundInr(10.005), 10.01);
  const totals = calculateInvoiceTotals(
    [
      { qty: 1, unitPrice: 2200, taxRate: 18 },
      { qty: 2, unitPrice: 520, taxRate: 18 },
    ],
    200
  );
  assert.equal(totals.subtotal, 3240);
  assert.equal(totals.taxTotal, 583.2);
  assert.equal(totals.discountAmount, 200);
  assert.equal(totals.grandTotal, 3623.2);
});

test('validators reject negative quantities, invalid plates, missing payment refs, and discount without reason', () => {
  const vehBad = validateCreateVehicle({
    type: 'car',
    registrationNumber: 'INVALID',
    make: 'Honda',
    model: 'City',
    year: 2022,
    fuelType: 'Petrol',
    odometer: 1000,
  });
  assert.ok(vehBad.errors.length > 0);
  assert.equal(normalizePlate('mh 12   ab 4821'), 'MH 12 AB 4821');

  const invBad = validateCreateInvoice({ jobId: 'job-1', discountAmount: 100, discountReason: '' });
  assert.ok(invBad.errors.some((e) => e.field === 'discountReason'));

  const payBad = validateRecordPayment({ invoiceId: 'inv-1', amount: 500, mode: 'UPI', reference: '' });
  assert.ok(payBad.errors.some((e) => e.field === 'reference'));

  const receiptNeg = validatePartMovement({ type: 'receipt', qtyDelta: -2, reason: 'Bad' });
  assert.ok(receiptNeg.errors.some((e) => e.field === 'qtyDelta'));

  const svcBad = validateUpdateService({ basePrice: -10, taxRate: 150 });
  assert.ok(svcBad.errors.some((e) => e.field === 'basePrice'));
  assert.ok(svcBad.errors.some((e) => e.field === 'taxRate'));

  const vehUpdBad = validateUpdateVehicle({ registrationNumber: 'BAD', odometer: -5 });
  assert.ok(vehUpdBad.errors.some((e) => e.field === 'registrationNumber'));
  assert.ok(vehUpdBad.errors.some((e) => e.field === 'odometer'));

  const walkInBad = validateWalkInCustomer({ name: '', mobile: '123', email: 'bad-email' });
  assert.equal(walkInBad.errors.length, 3);

  const reasonBad = validateReasonRequired({ reason: '   ' });
  assert.ok(reasonBad.errors.some((e) => e.field === 'reason'));
});

test('hasDangerousKeys detects NoSQL operator injection keys', () => {
  assert.equal(hasDangerousKeys({ filter: { $gt: 0 } }), true);
  assert.equal(hasDangerousKeys({ 'a.b': 1 }), true);
  assert.equal(hasDangerousKeys({ safe: { nested: 'ok' } }), false);
});

test('renderInvoicePdfBuffer generates valid A4 PDF 1.4 binary', () => {
  const buf = renderInvoicePdfBuffer({
    invoice: {
      invoiceNumber: 'INV-2026-0847',
      issuedAt: '03 Dec 2026, 10:18 AM',
      status: 'Issued',
      paymentStatus: 'Partially Paid',
      jobNumber: 'JOB-1041',
      subtotal: 3661,
      taxTotal: 659,
      discountAmount: 200,
      grandTotal: 4120,
      linesSnapshot: [{ description: 'Oil Service', qty: 1, unitPrice: 2200, taxRate: 18 }],
    },
    garage: { name: 'Apex Auto Care', address: 'Kothrud, Pune', contactNumber: '+91 20 2543 1180' },
    customer: { name: 'Meera Nair', mobile: '+91 98230 44120', address: 'Karve Nagar' },
    vehicle: { make: 'Honda', model: 'City ZX', year: 2022, registrationNumber: 'MH 14 XY 3102' },
    job: { odometer: 34800 },
  });

  const text = buf.toString('utf8');
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.includes('/MediaBox [0 0 595 842]'));
  assert.ok(text.includes('INV-2026-0847'));
  assert.ok(text.includes('%%EOF'));
});
