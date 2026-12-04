import React, { useState } from 'react';
import { FileDown, X, CheckCircle2, RotateCcw, Ban } from 'lucide-react';
import { useVsms } from '../context/VsmsContext';
import { Invoice, PaymentMode } from '../types/vsms';
import { formatInrFixed, StatusBadge } from './StatusBadge';

interface InvoiceDocumentModalProps {
  invoice: Invoice;
  onClose: () => void;
  readOnly?: boolean;
}

export function InvoiceDocumentModal({ invoice, onClose, readOnly = false }: InvoiceDocumentModalProps) {
  const {
    currentUser,
    garages,
    customers,
    vehicles,
    jobs,
    payments,
    recordPayment,
    reversePayment,
    cancelInvoice,
    transitionJobStatus,
  } = useVsms();

  const garage = garages.find((g) => g.id === invoice.garageId);
  const customer = customers.find((c) => c.id === invoice.customerId);
  const vehicle = vehicles.find((v) => v.id === invoice.vehicleId);
  const job = jobs.find((j) => j.id === invoice.jobId);
  const invPayments = payments.filter((p) => p.invoiceId === invoice.id);

  const paidSoFar = Number(
    invPayments.reduce((sum, p) => sum + p.amount, 0).toFixed(2)
  );
  const balanceDue = Number(Math.max(0, invoice.grandTotal - paidSoFar).toFixed(2));

  const [payAmount, setPayAmount] = useState(balanceDue > 0 ? balanceDue.toFixed(2) : '');
  const [payMode, setPayMode] = useState<PaymentMode>('UPI');
  const [payRef, setPayRef] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [reversingId, setReversingId] = useState<string | null>(null);
  const [reverseReason, setReverseReason] = useState('');

  const [showCancel, setShowCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const [showDeliverOverride, setShowDeliverOverride] = useState(false);
  const [deliverOverrideReason, setDeliverOverrideReason] = useState('');

  const canManageBilling = currentUser.role === 'admin' && !readOnly;

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const num = parseFloat(payAmount);
    if (isNaN(num) || num <= 0) {
      setErrorMsg('Enter a valid positive amount.');
      return;
    }
    const res = recordPayment({
      invoiceId: invoice.id,
      amount: num,
      mode: payMode,
      reference: payRef,
    });
    if (!res.ok) {
      setErrorMsg(res.message);
    } else {
      const nextDue = Number(Math.max(0, balanceDue - num).toFixed(2));
      setPayAmount(nextDue > 0 ? nextDue.toFixed(2) : '');
      setPayRef('');
    }
  };

  const handleMarkDelivered = () => {
    if (!job) return;
    setErrorMsg('');
    if (invoice.paymentStatus !== 'Paid' && !showDeliverOverride) {
      setShowDeliverOverride(true);
      return;
    }
    const res = transitionJobStatus(job.id, 'Delivered', 'Vehicle handed over to customer', deliverOverrideReason);
    if (!res.ok) {
      setErrorMsg(res.message);
    } else {
      setShowDeliverOverride(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center overflow-y-auto p-4 sm:p-6">
      <div className="bg-light-surface w-full max-w-5xl rounded-xl border border-light-outline-variant shadow-xl overflow-hidden my-4">
        {/* Header */}
        <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-6 py-4 flex flex-wrap items-center justify-between gap-4 no-print">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-mono text-2xl font-bold text-light-on-surface">{invoice.invoiceNumber}</h2>
              <StatusBadge status={invoice.status} size="md" />
              <StatusBadge status={invoice.paymentStatus} size="md" />
            </div>
            <p className="text-sm text-light-on-surface-variant tabular-nums">
              Issued {invoice.issuedAt} · Linked to {invoice.jobNumber} · Immutable tax invoice
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-sm font-semibold text-light-on-surface hover:bg-light-surface-container-low whitespace-nowrap"
            >
              <FileDown className="w-4 h-4" />
              <span>Download / Print PDF</span>
            </button>
            {canManageBilling && job && job.status === 'Ready for Delivery' && invoice.status === 'Issued' && (
              <button
                type="button"
                onClick={handleMarkDelivered}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-light-primary text-light-on-primary text-sm font-semibold hover:bg-light-primary-container whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Mark delivered</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice"
              className="inline-flex items-center justify-center w-11 h-11 rounded-lg border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {errorMsg && (
          <div className="mx-6 mt-4 p-3 rounded-lg bg-light-error-container text-light-on-error-container text-sm font-medium no-print">
            {errorMsg}
          </div>
        )}

        {showDeliverOverride && (
          <div className="mx-6 mt-4 p-4 rounded-lg bg-warning-container border border-warning/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 no-print">
            <div className="flex-1">
              <p className="text-sm font-semibold text-on-warning-container">
                Invoice is {invoice.paymentStatus} (FR-PAY-07). Enter Admin override reason to deliver without full payment:
              </p>
              <input
                type="text"
                value={deliverOverrideReason}
                onChange={(e) => setDeliverOverrideReason(e.target.value)}
                placeholder="e.g., Corporate credit approved; balance via NEFT tomorrow"
                className="mt-2 w-full min-h-[40px] px-3 rounded border border-light-outline bg-white text-sm"
              />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowDeliverOverride(false)}
                className="px-3 py-2 rounded border border-light-outline-variant bg-white text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleMarkDelivered}
                className="px-4 py-2 rounded bg-light-primary text-white text-xs font-semibold"
              >
                Confirm Override & Deliver
              </button>
            </div>
          </div>
        )}

        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 8 cols: Printable A4 Invoice Sheet */}
          <section className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 flex flex-col gap-6">
            <div className="flex flex-wrap justify-between gap-4 pb-4 border-b border-light-outline-variant">
              <div>
                <h3 className="font-headline text-lg font-bold text-light-primary">{garage?.name}</h3>
                <p className="text-xs text-light-on-surface-variant">{garage?.address}</p>
                <p className="font-mono text-xs text-light-on-surface-variant mt-0.5">
                  GSTIN: {garage?.gstin || 'Unregistered'} · {garage?.contactNumber}
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs font-semibold text-light-on-surface-variant">TAX INVOICE</span>
                <p className="font-mono text-sm font-bold text-light-on-surface">{invoice.invoiceNumber}</p>
                <p className="font-mono text-xs text-light-on-surface-variant">{invoice.issuedAt}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-light-outline-variant">
              <div>
                <span className="text-xs font-semibold text-light-on-surface-variant">Billed to</span>
                <p className="text-base font-semibold text-light-on-surface">{customer?.name}</p>
                <p className="font-mono text-xs text-light-on-surface-variant tabular-nums">{customer?.mobile}</p>
                <p className="text-xs text-light-on-surface-variant">{customer?.address}</p>
              </div>
              <div>
                <span className="text-xs font-semibold text-light-on-surface-variant">Vehicle</span>
                <p className="text-base font-semibold text-light-on-surface">
                  {vehicle?.make} {vehicle?.model} ({vehicle?.year})
                </p>
                <p className="font-mono text-xs text-light-on-surface-variant tabular-nums">
                  {vehicle?.registrationNumber} · {job?.odometer.toLocaleString('en-IN')} km
                </p>
              </div>
            </div>

            {invoice.status === 'Cancelled' && (
              <div className="p-3 rounded-lg bg-light-error-container text-light-on-error-container text-sm">
                <strong>Invoice Cancelled</strong> · Credit Note: <span className="font-mono">{invoice.creditNoteRef}</span> · Reason: {invoice.cancelReason}
              </div>
            )}

            <div className="w-full overflow-x-auto border border-light-outline-variant rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                    <th className="px-4 py-2.5 text-xs font-semibold text-light-on-surface-variant">Approved item</th>
                    <th className="px-4 py-2.5 text-xs font-semibold text-light-on-surface-variant text-right">Qty</th>
                    <th className="px-4 py-2.5 text-xs font-semibold text-light-on-surface-variant text-right">Rate</th>
                    <th className="px-4 py-2.5 text-xs font-semibold text-light-on-surface-variant text-right">Tax</th>
                    <th className="px-4 py-2.5 text-xs font-semibold text-light-on-surface-variant text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {invoice.linesSnapshot.map((line) => {
                    const base = line.qty * line.unitPrice;
                    const tax = base * (line.taxRate / 100);
                    const rowTotal = base + tax;
                    return (
                      <tr key={line.id}>
                        <td className="px-4 py-3 text-sm text-light-on-surface">{line.description}</td>
                        <td className="px-4 py-3 font-mono text-xs text-right tabular-nums">{line.qty}</td>
                        <td className="px-4 py-3 font-mono text-xs text-right tabular-nums">{formatInrFixed(line.unitPrice)}</td>
                        <td className="px-4 py-3 font-mono text-xs text-right tabular-nums">
                          {formatInrFixed(tax)} ({line.taxRate}%)
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-right tabular-nums">
                          {formatInrFixed(rowTotal)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col items-end gap-1.5">
              <div className="w-full sm:w-72 flex items-center justify-between text-sm text-light-on-surface-variant">
                <span>Taxable Subtotal</span>
                <span className="font-mono tabular-nums">{formatInrFixed(invoice.subtotal)}</span>
              </div>
              <div className="w-full sm:w-72 flex items-center justify-between text-sm text-light-on-surface-variant">
                <span>Total GST</span>
                <span className="font-mono tabular-nums">{formatInrFixed(invoice.taxTotal)}</span>
              </div>
              {invoice.discountAmount > 0 && (
                <div className="w-full sm:w-72 flex items-center justify-between text-sm text-light-secondary">
                  <span>Discount (Audited)</span>
                  <span className="font-mono tabular-nums">- {formatInrFixed(invoice.discountAmount)}</span>
                </div>
              )}
              <div className="w-full sm:w-72 pt-2 mt-1 border-t border-light-outline-variant flex items-center justify-between">
                <span className="font-headline text-base font-bold text-light-on-surface">Grand total</span>
                <span className="font-headline text-xl font-bold text-light-on-surface tabular-nums">
                  {formatInrFixed(invoice.grandTotal)}
                </span>
              </div>
            </div>

            {garage?.invoiceFooter && (
              <p className="text-xs text-light-on-surface-variant border-t border-light-outline-variant pt-3">
                {garage.invoiceFooter} {garage.upiId ? `· UPI ID: ${garage.upiId}` : ''}
              </p>
            )}

            {canManageBilling && invoice.status === 'Issued' && (
              <div className="pt-2 border-t border-light-outline-variant flex justify-between items-center no-print">
                {!showCancel ? (
                  <button
                    type="button"
                    onClick={() => setShowCancel(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-light-error hover:underline"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    Cancel invoice / Issue credit note
                  </button>
                ) : (
                  <div className="w-full flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                    <input
                      type="text"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Mandatory reason for cancellation / credit note"
                      className="flex-1 min-h-[38px] px-3 rounded border border-light-outline text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const res = cancelInvoice(invoice.id, cancelReason);
                        if (!res.ok) setErrorMsg(res.message);
                        else setShowCancel(false);
                      }}
                      className="px-3 py-2 rounded bg-light-error text-white text-xs font-semibold"
                    >
                      Confirm Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCancel(false)}
                      className="px-3 py-2 rounded border border-light-outline-variant text-xs font-semibold"
                    >
                      Keep
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Right 4 cols: Payment Summary & Record Payment */}
          <aside className="lg:col-span-4 flex flex-col gap-4 no-print">
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col gap-4">
              <h3 className="font-headline text-base font-semibold text-light-on-surface">Payment summary</h3>
              <div className="flex items-center justify-between text-sm">
                <span className="text-light-on-surface-variant">Paid so far</span>
                <span className="font-mono font-semibold text-success tabular-nums">{formatInrFixed(paidSoFar)}</span>
              </div>
              <div className="flex items-center justify-between pb-3 border-b border-light-outline-variant">
                <span className="text-sm font-semibold text-light-on-surface">Balance due</span>
                <span className="font-headline text-xl font-bold text-light-primary tabular-nums">
                  {formatInrFixed(balanceDue)}
                </span>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-light-on-surface-variant">Recorded payments</span>
                {invPayments.length === 0 ? (
                  <p className="text-xs text-light-on-surface-variant py-2">No payments recorded yet.</p>
                ) : (
                  invPayments.map((p) => (
                    <div
                      key={p.id}
                      className={`rounded-lg p-2.5 flex flex-col gap-1 ${
                        p.amount < 0 ? 'bg-light-error-container/50' : 'bg-light-surface-container-low'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-light-on-surface truncate">
                            {p.mode} · {p.reference}
                          </p>
                          <p className="text-[11px] text-light-on-surface-variant tabular-nums">{p.date}</p>
                        </div>
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                            p.amount < 0 ? 'text-light-error' : 'text-light-on-surface'
                          }`}
                        >
                          {formatInrFixed(p.amount)}
                        </span>
                      </div>
                      {canManageBilling && !p.reversed && p.amount > 0 && (
                        <div>
                          {reversingId === p.id ? (
                            <div className="flex gap-1.5 mt-1">
                              <input
                                type="text"
                                value={reverseReason}
                                onChange={(e) => setReverseReason(e.target.value)}
                                placeholder="Reversal reason"
                                className="flex-1 px-2 py-1 text-xs rounded border border-light-outline bg-white"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const res = reversePayment(p.id, reverseReason);
                                  if (!res.ok) setErrorMsg(res.message);
                                  else {
                                    setReversingId(null);
                                    setReverseReason('');
                                  }
                                }}
                                className="px-2 py-1 rounded bg-light-error text-white text-[11px] font-semibold"
                              >
                                Void
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setReversingId(p.id)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-light-error hover:underline mt-0.5"
                            >
                              <RotateCcw className="w-3 h-3" /> Reverse payment
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {canManageBilling && invoice.status === 'Issued' && balanceDue > 0 && (
              <form
                onSubmit={handleRecordPayment}
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col gap-3.5"
              >
                <h3 className="font-headline text-base font-semibold text-light-on-surface">Record payment</h3>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-light-on-surface">Amount (INR)</span>
                  <input
                    type="number"
                    step="0.01"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-light-outline-variant font-mono text-sm tabular-nums focus:border-light-primary focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-light-on-surface">Payment mode</span>
                  <select
                    value={payMode}
                    onChange={(e) => setPayMode(e.target.value as PaymentMode)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-light-outline-variant text-sm focus:border-light-primary focus:outline-none bg-white"
                  >
                    <option value="UPI">UPI</option>
                    <option value="Cash">Cash</option>
                    <option value="Card Terminal">Card Terminal</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-light-on-surface">Reference ID</span>
                  <input
                    type="text"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder={payMode === 'Cash' ? 'Optional for cash' : 'Required for non-cash (e.g. #UPI99201)'}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-light-outline-variant font-mono text-sm focus:border-light-primary focus:outline-none"
                  />
                </label>

                <button
                  type="submit"
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-light-primary text-light-on-primary text-sm font-semibold hover:bg-light-primary-container transition-colors"
                >
                  Record {payAmount ? formatInrFixed(Number(payAmount) || 0) : ''} payment
                </button>
              </form>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
