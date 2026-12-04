/**
 * Pure-JS deterministic A4 PDF generator for VSMS Tax Invoices (FR-BILL-05).
 * Produces valid PDF 1.4 binary output on A4 (595 x 842 pt) with no external binaries.
 */

function escapePdfText(str) {
  return String(str ?? '')
    .replace(/[^\x20-\x7E]/g, (ch) => (ch === '₹' ? 'INR ' : ' '))
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function money(val) {
  return `INR ${Number(val || 0).toFixed(2)}`;
}

export function renderInvoicePdfBuffer({ invoice, garage, customer, vehicle, job }) {
  const ops = [];
  const line = (x1, y1, x2, y2) => {
    ops.push(`0.75 w 0.82 0.84 0.87 RG ${x1} ${y1} m ${x2} ${y2} l S`);
  };
  const text = (x, y, str, size = 10, bold = false) => {
    const font = bold ? '/F2' : '/F1';
    ops.push(`BT ${font} ${size} Tf 0.1 0.12 0.15 rg ${x} ${y} Td (${escapePdfText(str)}) Tj ET`);
  };

  // Header
  text(42, 795, garage?.name || 'VSMS Workshop', 16, true);
  text(42, 778, garage?.address || '', 9, false);
  text(42, 764, `GSTIN: ${garage?.gstin || 'Unregistered'} | Tel: ${garage?.contactNumber || '-'}`, 9, false);

  text(410, 795, 'TAX INVOICE', 14, true);
  text(410, 778, invoice.invoiceNumber, 11, true);
  text(410, 764, `Issued: ${invoice.issuedAt}`, 9, false);
  text(410, 750, `Status: ${invoice.status} (${invoice.paymentStatus})`, 9, false);

  line(42, 738, 553, 738);

  // Customer & Vehicle
  text(42, 718, 'BILLED TO', 8, true);
  text(42, 703, customer?.name || '-', 11, true);
  text(42, 689, `${customer?.mobile || '-'} | ${customer?.address || '-'}`, 9, false);

  text(310, 718, 'VEHICLE & JOB', 8, true);
  text(310, 703, `${vehicle?.make || ''} ${vehicle?.model || ''} (${vehicle?.year || ''})`.trim(), 11, true);
  text(
    310,
    689,
    `${vehicle?.registrationNumber || '-'} | Job: ${invoice.jobNumber} | Odo: ${job?.odometer ?? '-'} km`,
    9,
    false
  );

  line(42, 672, 553, 672);

  if (invoice.status === 'Cancelled') {
    text(
      42,
      655,
      `CANCELLED - Credit Note: ${invoice.creditNoteRef || '-'} | Reason: ${invoice.cancelReason || '-'}`,
      9,
      true
    );
  }

  // Table header
  let y = invoice.status === 'Cancelled' ? 632 : 648;
  text(42, y, 'Item Description', 9, true);
  text(305, y, 'Qty', 9, true);
  text(350, y, 'Rate', 9, true);
  text(425, y, 'Tax', 9, true);
  text(490, y, 'Total', 9, true);
  line(42, y - 6, 553, y - 6);
  y -= 24;

  for (const item of invoice.linesSnapshot || []) {
    if (y < 140) break;
    const base = Number(item.qty) * Number(item.unitPrice);
    const tax = base * (Number(item.taxRate) / 100);
    const total = base + tax;
    const desc = String(item.description || '').slice(0, 44);
    text(42, y, desc, 9, false);
    text(305, y, String(item.qty), 9, false);
    text(350, y, money(item.unitPrice), 9, false);
    text(425, y, `${item.taxRate}%`, 9, false);
    text(490, y, money(total), 9, true);
    y -= 18;
  }

  line(42, y + 4, 553, y + 4);
  y -= 18;

  text(350, y, 'Taxable Subtotal:', 9, false);
  text(465, y, money(invoice.subtotal), 9, false);
  y -= 16;
  text(350, y, 'Total GST:', 9, false);
  text(465, y, money(invoice.taxTotal), 9, false);
  y -= 16;
  if (Number(invoice.discountAmount) > 0) {
    text(350, y, 'Discount:', 9, false);
    text(465, y, `- ${money(invoice.discountAmount)}`, 9, false);
    y -= 16;
  }
  line(350, y + 8, 553, y + 8);
  text(350, y - 6, 'Grand Total:', 11, true);
  text(465, y - 6, money(invoice.grandTotal), 11, true);

  // Footer
  text(42, 70, garage?.invoiceFooter || 'Thank you for servicing with VSMS.', 8, false);
  if (garage?.upiId) {
    text(42, 56, `UPI Payment ID: ${garage.upiId}`, 8, false);
  }
  text(42, 42, 'System-generated A4 Tax Invoice (VSMS Platform)', 8, false);

  const streamContent = ops.join('\n');
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj',
    '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj',
    `6 0 obj << /Length ${Buffer.byteLength(streamContent, 'utf8')} >> stream\n${streamContent}\nendstream endobj`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${obj}\n`;
  }
  const xrefStart = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}
