export function roundInr(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function calculateInvoiceTotals(lines, discountAmount = 0) {
  const subtotal = roundInr(
    lines.reduce((acc, l) => acc + Number(l.qty) * Number(l.unitPrice), 0)
  );
  const taxTotal = roundInr(
    lines.reduce((acc, l) => acc + Number(l.qty) * Number(l.unitPrice) * (Number(l.taxRate) / 100), 0)
  );
  const discount = roundInr(discountAmount);
  const grandTotal = roundInr(Math.max(0, subtotal + taxTotal - discount));
  return {
    subtotal,
    taxTotal,
    discountAmount: discount,
    grandTotal,
  };
}
