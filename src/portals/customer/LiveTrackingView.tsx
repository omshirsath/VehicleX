import { useState } from 'react';
import { CheckCircle2, Clock, Circle, AlertTriangle, Radio } from 'lucide-react';
import { useVsms } from '../../context/VsmsContext';
import { formatInrFixed, StatusBadge } from '../../components/StatusBadge';
import { JobStatus } from '../../types/vsms';

export function LiveTrackingView({ initialJobId }: { initialJobId?: string }) {
  const { currentUser, jobs, vehicles, users, garages, decideEstimate } = useVsms();
  const customerId = currentUser.customerId || 'cust-rohan';

  const myJobs = jobs.filter((j) => j.customerId === customerId);
  const [selectedJobId, setSelectedJobId] = useState(
    initialJobId || myJobs.find((j) => j.status !== 'Delivered' && j.status !== 'Cancelled')?.id || myJobs[0]?.id || ''
  );

  const job = myJobs.find((j) => j.id === selectedJobId) || myJobs[0];

  if (!job) {
    return (
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-10 text-center">
        <h2 className="font-headline text-xl font-semibold text-light-on-surface">No active or past service jobs</h2>
        <p className="text-sm text-light-on-surface-variant mt-1">
          Book a service slot and once your vehicle is checked in, live tracking appears here.
        </p>
      </div>
    );
  }

  const vehicle = vehicles.find((v) => v.id === job.vehicleId);
  const mechanic = users.find((u) => u.id === job.mechanicId);
  const garage = garages.find((g) => g.id === job.garageId);
  const pendingEstimate = job.estimates.find((e) => e.status === 'Sent');

  const standardSteps: { label: JobStatus; sub: string }[] = [
    { label: 'Checked-in', sub: 'Front desk intake & odometer check' },
    { label: 'Inspection', sub: 'Multi-point inspection by mechanic' },
    { label: 'Awaiting Approval', sub: 'Customer approval for extra work' },
    { label: 'In Progress', sub: 'Service & approved repairs' },
    { label: 'Quality Check', sub: 'Final test & inspection' },
    { label: 'Ready for Delivery', sub: 'Invoice issued & ready for pickup' },
    { label: 'Delivered', sub: 'Handed over to owner' },
  ];

  const order: JobStatus[] = standardSteps.map((s) => s.label);
  const currentIdx = order.indexOf(job.status);

  return (
    <div className="flex flex-col gap-6">
      {myJobs.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-light-on-surface-variant mr-1">Your jobs:</span>
          {myJobs.map((j) => {
            const v = vehicles.find((x) => x.id === j.vehicleId);
            const active = j.id === job.id;
            return (
              <button
                key={j.id}
                type="button"
                onClick={() => setSelectedJobId(j.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:border-light-primary'
                }`}
              >
                <span className="font-mono">{j.jobNumber}</span> · {v?.model}
              </button>
            );
          })}
        </div>
      )}

      {/* Job Header */}
      <header className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl sm:text-3xl font-bold text-light-on-surface">{job.jobNumber}</h1>
            <StatusBadge status={job.status} size="md" />
          </div>
          <p className="text-sm text-light-on-surface-variant tabular-nums">
            {vehicle?.make} {vehicle?.model} · <span className="font-mono">{vehicle?.registrationNumber}</span> · Odometer{' '}
            {job.odometer.toLocaleString('en-IN')} km · Mechanic: {mechanic?.name || 'Assigning'} · {garage?.name}
          </p>
        </div>

        <div className="flex flex-col sm:items-end gap-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-light-secondary">
            <Radio className="w-3.5 h-3.5" />
            <span>Live updates (&lt;= 5s)</span>
          </span>
          <span className="font-headline text-base font-semibold text-light-on-surface tabular-nums">
            Expected: {job.expectedDelivery}
          </span>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 7 cols: Estimate Approval + Job Scope */}
        <div className="lg:col-span-7 flex flex-col gap-6 min-w-0">
          {pendingEstimate ? (
            <section className="flex flex-col gap-3">
              <h2 className="font-headline text-lg font-semibold text-light-on-surface">Additional work estimate</h2>
              <article className="bg-light-surface-container-lowest border-2 border-warning rounded-xl p-6 flex flex-col gap-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-warning" />
                      <h3 className="font-headline text-base font-bold text-light-on-surface">{pendingEstimate.title}</h3>
                    </div>
                    <p className="text-sm text-light-on-surface-variant mt-1">{pendingEstimate.notes}</p>
                  </div>
                  <span className="font-mono text-xs text-light-on-surface-variant tabular-nums">
                    Requested {pendingEstimate.requestedAt}
                  </span>
                </div>

                <div className="bg-light-surface-container-low rounded-lg p-4 flex flex-col gap-2.5">
                  {pendingEstimate.items.map((item) => {
                    const gross = item.qty * item.unitPrice * (1 + item.taxRate / 100);
                    return (
                      <div key={item.id} className="flex items-center justify-between text-sm">
                        <span className="text-light-on-surface">
                          {item.description} × {item.qty}
                        </span>
                        <span className="font-mono font-medium tabular-nums">{formatInrFixed(gross)}</span>
                      </div>
                    );
                  })}
                  <div className="border-t border-light-outline-variant pt-2.5 mt-1 flex items-center justify-between">
                    <span className="text-sm font-semibold text-light-on-surface">Additional total (incl. tax)</span>
                    <span className="font-headline text-lg font-bold text-light-on-surface tabular-nums">
                      {formatInrFixed(
                        pendingEstimate.items.reduce(
                          (acc, it) => acc + it.qty * it.unitPrice * (1 + it.taxRate / 100),
                          0
                        )
                      )}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => decideEstimate(job.id, pendingEstimate.id, 'Rejected', 'Portal')}
                    className="min-h-[44px] px-5 py-2 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-sm font-semibold text-light-on-surface hover:bg-light-surface-container-low"
                  >
                    Reject extra work
                  </button>
                  <button
                    type="button"
                    onClick={() => decideEstimate(job.id, pendingEstimate.id, 'Approved', 'Portal')}
                    className="min-h-[44px] px-5 py-2 rounded-lg bg-light-primary text-light-on-primary text-sm font-semibold hover:bg-light-primary-container"
                  >
                    Approve{' '}
                    {formatInrFixed(
                      pendingEstimate.items.reduce(
                        (acc, it) => acc + it.qty * it.unitPrice * (1 + it.taxRate / 100),
                        0
                      )
                    )}
                  </button>
                </div>
              </article>
            </section>
          ) : (
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-headline text-base font-semibold text-light-on-surface">
                  No pending estimate approvals
                </h2>
                <p className="text-xs text-light-on-surface-variant mt-0.5">
                  Any additional findings or parts beyond your booked scope require your explicit approval here.
                </p>
              </div>
              <CheckCircle2 className="w-5 h-5 text-success shrink-0" />
            </div>
          )}

          {/* Approved Work Scope */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col gap-3">
            <h3 className="font-headline text-base font-semibold text-light-on-surface">Approved job items</h3>
            <div className="divide-y divide-light-outline-variant">
              {job.lines.map((line) => (
                <div key={line.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <div>
                    <p className="font-medium text-light-on-surface">{line.description}</p>
                    <p className="text-xs text-light-on-surface-variant capitalize">
                      {line.type} · Qty {line.qty}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold tabular-nums">
                    {formatInrFixed(line.qty * line.unitPrice * (1 + line.taxRate / 100))}
                  </span>
                </div>
              ))}
            </div>
            {job.mechanicNotes && (
              <div className="mt-2 p-3 rounded-lg bg-light-surface-container-low text-xs text-light-on-surface">
                <strong>Mechanic notes:</strong> {job.mechanicNotes}
              </div>
            )}
          </section>
        </div>

        {/* Right 5 cols: Service Timeline */}
        <aside className="lg:col-span-5 flex flex-col gap-3">
          <h2 className="font-headline text-lg font-semibold text-light-on-surface">Service timeline</h2>
          <ol className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 flex flex-col gap-5">
            {standardSteps.map((step, idx) => {
              const matchedEvent = [...job.statusHistory].reverse().find((h) => h.toStatus === step.label);
              const isCurrent = job.status === step.label;
              const isCompleted =
                Boolean(matchedEvent) && (!isCurrent || step.label === 'Delivered' || idx < currentIdx);

              return (
                <li key={step.label} className="flex items-start gap-3">
                  {isCompleted ? (
                    <CheckCircle2 className="w-5 h-5 text-success shrink-0 mt-0.5" />
                  ) : isCurrent ? (
                    <Clock className="w-5 h-5 text-warning shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-5 h-5 text-light-outline-variant shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1 min-w-0 flex items-start justify-between gap-2">
                    <div>
                      <p
                        className={`text-sm font-semibold ${
                          isCurrent
                            ? 'text-warning'
                            : isCompleted
                            ? 'text-light-on-surface'
                            : 'text-light-on-surface-variant'
                        }`}
                      >
                        {step.label}
                      </p>
                      <p className="text-xs text-light-on-surface-variant mt-0.5">
                        {matchedEvent?.note || step.sub}
                      </p>
                    </div>
                    {matchedEvent && (
                      <span className="font-mono text-[11px] text-light-on-surface-variant tabular-nums shrink-0">
                        {matchedEvent.timestamp}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </aside>
      </div>
    </div>
  );
}
