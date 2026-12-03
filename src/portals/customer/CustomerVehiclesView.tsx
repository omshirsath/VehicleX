import React, { useState } from 'react';
import { Car, Bike, Plus, Star, CalendarClock, Receipt } from 'lucide-react';
import { useVsms } from '../../context/VsmsContext';
import { Invoice, VehicleType } from '../../types/vsms';
import { formatInrFixed } from '../../components/StatusBadge';

export function CustomerVehiclesView({ onOpenInvoice }: { onOpenInvoice: (inv: Invoice) => void }) {
  const { currentUser, vehicles, jobs, invoices, garages, addVehicle, setDefaultVehicle } = useVsms();
  const customerId = currentUser.customerId || 'cust-rohan';

  const myVehicles = vehicles.filter((v) => v.customerId === customerId && !v.archived);
  const [selectedVehicleId, setSelectedVehicleId] = useState(myVehicles[0]?.id || '');
  const [showAddForm, setShowAddForm] = useState(false);

  const [vType, setVType] = useState<VehicleType>('car');
  const [plate, setPlate] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState(2023);
  const [fuelType, setFuelType] = useState<'Petrol' | 'Diesel' | 'CNG' | 'Electric'>('Petrol');
  const [odometer, setOdometer] = useState(12000);
  const [formError, setFormError] = useState('');

  const activeVeh = myVehicles.find((v) => v.id === selectedVehicleId) || myVehicles[0];
  const vehicleHistory = activeVeh
    ? jobs.filter((j) => j.vehicleId === activeVeh.id && j.status === 'Delivered')
    : [];

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const res = addVehicle({
      customerId,
      type: vType,
      registrationNumber: plate,
      make,
      model,
      year: Number(year),
      fuelType,
      odometer: Number(odometer),
    });
    if (!res.ok) {
      setFormError(res.message);
      return;
    }
    if (res.id) setSelectedVehicleId(res.id);
    setShowAddForm(false);
    setPlate('');
    setMake('');
    setModel('');
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-light-on-surface">
            My vehicles & service history
          </h1>
          <p className="text-sm text-light-on-surface-variant">
            Manage cars and bikes, view cross-garage service records, and track next-service due dates
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm(!showAddForm)}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-light-primary text-light-on-primary text-sm font-semibold hover:bg-light-primary-container"
        >
          <Plus className="w-4 h-4" />
          <span>Add vehicle</span>
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAdd}
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 flex flex-col gap-4"
        >
          <h2 className="font-headline text-base font-semibold">Register new vehicle</h2>
          {formError && (
            <div className="p-3 rounded-lg bg-light-error-container text-light-on-error-container text-xs font-medium">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold">Vehicle type</span>
              <select
                value={vType}
                onChange={(e) => setVType(e.target.value as VehicleType)}
                className="min-h-[44px] px-3 rounded-lg border border-light-outline-variant bg-white text-sm"
              >
                <option value="car">Car</option>
                <option value="bike">Bike / Scooter</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold">Registration number</span>
              <input
                type="text"
                value={plate}
                onChange={(e) => setPlate(e.target.value)}
                placeholder="MH 12 EF 2048"
                className="min-h-[44px] px-3 rounded-lg border border-light-outline-variant font-mono text-sm uppercase"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold">Fuel type</span>
              <select
                value={fuelType}
                onChange={(e) => setFuelType(e.target.value as typeof fuelType)}
                className="min-h-[44px] px-3 rounded-lg border border-light-outline-variant bg-white text-sm"
              >
                <option value="Petrol">Petrol</option>
                <option value="Diesel">Diesel</option>
                <option value="CNG">CNG</option>
                <option value="Electric">Electric</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold">Make</span>
              <input
                type="text"
                value={make}
                onChange={(e) => setMake(e.target.value)}
                placeholder="e.g., Maruti Suzuki, TVS"
                className="min-h-[44px] px-3 rounded-lg border border-light-outline-variant text-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold">Model</span>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="e.g., Baleno Alpha"
                className="min-h-[44px] px-3 rounded-lg border border-light-outline-variant text-sm"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold">Year</span>
                <input
                  type="number"
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="min-h-[44px] px-3 rounded-lg border border-light-outline-variant font-mono text-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold">Odometer (km)</span>
                <input
                  type="number"
                  value={odometer}
                  onChange={(e) => setOdometer(Number(e.target.value))}
                  className="min-h-[44px] px-3 rounded-lg border border-light-outline-variant font-mono text-sm"
                />
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[40px] px-4 rounded-lg border border-light-outline-variant text-sm font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] px-5 rounded-lg bg-light-primary text-light-on-primary text-sm font-semibold"
            >
              Save vehicle
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 flex flex-col gap-3">
          {myVehicles.map((v) => {
            const Icon = v.type === 'bike' ? Bike : Car;
            const selected = activeVeh?.id === v.id;
            return (
              <div
                key={v.id}
                onClick={() => setSelectedVehicleId(v.id)}
                className={`cursor-pointer p-5 rounded-xl border transition-colors ${
                  selected
                    ? 'bg-light-surface-container-lowest border-2 border-light-primary'
                    : 'bg-light-surface-container-lowest border-light-outline-variant hover:border-light-primary'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-5 h-5 text-light-primary shrink-0" />
                    <h3 className="font-headline text-base font-semibold text-light-on-surface truncate">
                      {v.make} {v.model} ({v.year})
                    </h3>
                  </div>
                  <span className="font-mono text-xs bg-light-surface-container-low px-2.5 py-1 rounded text-light-on-surface-variant shrink-0">
                    {v.registrationNumber}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-light-on-surface-variant">
                  <span className="tabular-nums">
                    {v.fuelType} · {v.odometer.toLocaleString('en-IN')} km
                  </span>
                  {v.isDefault ? (
                    <span className="inline-flex items-center gap-1 text-light-secondary font-semibold">
                      <Star className="w-3.5 h-3.5 fill-current" /> Default
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDefaultVehicle(v.id);
                      }}
                      className="text-light-primary font-semibold hover:underline"
                    >
                      Set default
                    </button>
                  )}
                </div>
                {v.nextServiceDueDate && (
                  <div className="mt-3 pt-2.5 border-t border-light-outline-variant flex items-center gap-1.5 text-xs text-light-primary font-medium">
                    <CalendarClock className="w-3.5 h-3.5" />
                    <span>Next service due: {v.nextServiceDueDate}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <section className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-light-outline-variant pb-3">
            <div>
              <h2 className="font-headline text-lg font-semibold text-light-on-surface">
                Service history — {activeVeh?.make} {activeVeh?.model}
              </h2>
              <p className="text-xs text-light-on-surface-variant">
                Sorted newest first · Last serviced {activeVeh?.lastServiceDate || 'No services yet'}
              </p>
            </div>
          </div>

          {vehicleHistory.length === 0 ? (
            <div className="py-10 text-center text-sm text-light-on-surface-variant">
              No services yet for this vehicle.
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {vehicleHistory.map((job) => {
                const g = garages.find((x) => x.id === job.garageId);
                const inv = invoices.find((i) => i.jobId === job.id && i.status === 'Issued');
                return (
                  <article
                    key={job.id}
                    className="p-4 rounded-xl bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-light-primary">{job.jobNumber}</span>
                        <span className="text-xs font-semibold text-light-on-surface">{g?.name}</span>
                      </div>
                      <span className="font-mono text-xs text-light-on-surface-variant tabular-nums">
                        {job.deliveredAt || job.createdAt} · {job.odometer.toLocaleString('en-IN')} km
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-light-on-surface">
                      {job.lines.map((l) => (
                        <span key={l.id}>
                          • {l.description} ({l.qty})
                        </span>
                      ))}
                    </div>
                    {inv && (
                      <div className="pt-2 border-t border-light-outline-variant flex items-center justify-between">
                        <span className="font-mono text-xs font-semibold text-light-on-surface tabular-nums">
                          {inv.invoiceNumber} · {formatInrFixed(inv.grandTotal)} ({inv.paymentStatus})
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenInvoice(inv)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-light-primary hover:underline"
                        >
                          <Receipt className="w-3.5 h-3.5" /> View invoice PDF
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
