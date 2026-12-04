import { CheckCircle2, Clock, AlertTriangle, XCircle, Wrench, ShieldAlert } from 'lucide-react';

interface StatusBadgeProps {
  status: string;
  size?: 'sm' | 'md';
}

export function StatusBadge({ status, size = 'sm' }: StatusBadgeProps) {
  const s = status.toLowerCase();

  let classes = 'bg-light-surface-container-high text-light-on-surface';
  let Icon = Clock;

  if (
    s.includes('ready') ||
    s === 'delivered' ||
    s === 'paid' ||
    s === 'active' ||
    s === 'approved' ||
    s === 'completed'
  ) {
    classes = 'bg-success-container text-on-success-container';
    Icon = CheckCircle2;
  } else if (
    s.includes('awaiting approval') ||
    s.includes('partially paid') ||
    s === 'past due' ||
    s === 'trial' ||
    s === 'pending verification'
  ) {
    classes = 'bg-warning-container text-on-warning-container';
    Icon = AlertTriangle;
  } else if (
    s.includes('awaiting parts') ||
    s === 'unpaid' ||
    s === 'cancelled' ||
    s === 'rejected' ||
    s === 'suspended' ||
    s === 'deactivated' ||
    s === 'overdue' ||
    s === 'no-show'
  ) {
    classes = 'bg-light-error-container text-light-on-error-container';
    Icon = s === 'suspended' ? ShieldAlert : XCircle;
  } else if (
    s === 'in progress' ||
    s === 'confirmed' ||
    s === 'issued' ||
    s === 'inspection' ||
    s === 'quality check'
  ) {
    classes = 'bg-light-secondary-container text-light-on-secondary-container';
    Icon = Wrench;
  }

  return (
    <span
      role="status"
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold whitespace-nowrap shrink-0 ${
        size === 'sm' ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'
      } ${classes}`}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

export function formatInr(amount: number) {
  const clean = Math.round((amount + Number.EPSILON) * 100) / 100;
  return `₹${clean.toLocaleString('en-IN', {
    minimumFractionDigits: clean % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatInrFixed(amount: number) {
  const clean = Math.round((amount + Number.EPSILON) * 100) / 100;
  return `₹${clean.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
