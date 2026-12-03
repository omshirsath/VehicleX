import React, { useEffect, useState } from 'react';
import {
  CalendarPlus,
  Car,
  Bike,
  CheckCircle2,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import { useVsms } from '../../context/VsmsContext';
import { formatInr, StatusBadge } from '../../components/StatusBadge';

interface BookServiceViewProps {
  onBack: () => void;
  onSuccess: () => void;
}

const DATES = [
  { value: '2026-12-03', label: 'Today, 03 Dec' },
  { value: '2026-12-04', label: 'Thu, 04 Dec' },
  { value: '2026-12-05', label: 'Fri, 05 Dec' },
  { value: '2026-12-25', label: 'Holiday, 25 Dec' },
];

const SLOTS = ['10:00 AM IST', '12:30 PM IST', '03:00 PM IST', '05:00 PM IST'];

export function BookServiceView({ onBack, onSuccess }: BookServiceViewProps) {
  const {
    currentUser,
    garages,
    vehicles,
    services,
    bookings,
    createBooking,
  } = useVsms();

  const customerId = currentUser.customerId || 'cust-rohan';
  const myVehicles = vehicles.filter((v) => v.customerId === customerId && !v.archived);
  const availableGarages = garages.filter((g) => g.subscriptionStatus !== 'Archived');

  const [selectedGarageId, setSelectedGarageId] = useState(
    availableGarages.find((g) => g.subscriptionStatus === 'Active')?.id || availableGarages[0]?.id || ''
  );
  const [selectedVehicleId, setSelectedVehicleId] = useState(
    myVehicles.find((v) => v.isDefault)?.id || myVehicles[0]?.id || ''
  );
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState(DATES[0].value);
  const [selectedSlot, setSelectedSlot] = useState(SLOTS[0]);
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const garage = garages.find((g) => g.id === selectedGarageId);
  const vehicle = myVehicles.find((v) => v.id === selectedVehicleId);

  const garageServices = services.filter(
    (s) =>
      s.garageId === selectedGarageId &&
      s.active &&
      (!vehicle || s.vehicleType === 'both' || s.vehicleType === vehicle.type)
  );

  const pickedServices = garageServices.filter((s) => selectedServiceIds.includes(s.id));
  const totalMins = pickedServices.reduce((acc, s) => acc + s.durationMins, 0);
  const indicativeTotal = pickedServices.reduce((acc, s) => acc + s.basePrice, 0);
  const isHoliday = garage?.holidays.includes(selectedDate) ?? false;

  // Keep selectedSlot synced to an available bay whenever garage, date, or bookings change
  useEffect(() => {
    if (!garage || isHoliday) return;
    const isSlotFull = (s: string) =>
      bookings.filter(
        (b) =>
          b.garageId === selectedGarageId &&
          b.date === selectedDate &&
          b.slotTime === s &&
          b.status !== 'Cancelled' &&
          b.status !== 'No-show'
      ).length >= garage.baysCapacity;

    if (isSlotFull(selectedSlot)) {
      const nextOpen = SLOTS.find((s) => !isSlotFull(s));
      if (nextOpen) setSelectedSlot(nextOpen);
    }
  }, [selectedGarageId, selectedDate, bookings, garage, isHoliday, selectedSlot]);

  const toggleService = (id: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleVehicleSwitch = (vId: string) => {
    setSelectedVehicleId(vId);
    setSelectedServiceIds([]);
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const res = createBooking({
      garageId: selectedGarageId,
      customerId,
      vehicleId: selectedVehicleId,
      serviceIds: selectedServiceIds,
      date: selectedDate,
      slotTime: selectedSlot,
      notes,
      source: 'Customer',
    });
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    onSuccess();
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-light-on-surface">
            Book service
          </h1>
          <p className="text-sm text-light-on-surface-variant">
            Select garage, vehicle, services, and real-time bay slot · Instant confirmation
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-4 py-2 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-sm font-semibold text-light-on-surface hover:bg-light-surface-container-low"
        >
          Back to home
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-lg bg-light-error-container text-light-on-error-container text-sm font-medium flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleConfirm} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 flex flex-col gap-8 min-w-0">
          {/* 0. Choose Garage */}
          <section className="flex flex-col gap-3">
            <h2 className="font-headline text-lg font-semibold text-light-on-surface">1. Choose garage</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {availableGarages.map((g) => {
                const isSuspended = g.subscriptionStatus === 'Suspended';
                const active = selectedGarageId === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    disabled={isSuspended}
                    onClick={() => {
                      setSelectedGarageId(g.id);
                      setSelectedServiceIds([]);
                    }}
                    className={`text-left p-4 rounded-xl border transition-colors ${
                      isSuspended
                        ? 'bg-light-surface-container-high border-light-outline-variant opacity-70 cursor-not-allowed'
                        : active
                        ? 'bg-light-surface-container-lowest border-2 border-light-primary'
                        : 'bg-light-surface-container-lowest border-light-outline-variant hover:border-light-primary'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-light-on-surface">{g.name}</span>
                      {isSuspended ? (
                        <StatusBadge status="Temporarily unavailable" />
                      ) : (
                        <span className="text-xs font-medium text-light-secondary">{g.city}</span>
                      )}
                    </div>
                    <p className="text-xs text-light-on-surface-variant mt-1">{g.address}</p>
                    <p className="font-mono text-[11px] text-light-on-surface-variant mt-1.5">{g.workingHours}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Select Vehicle */}
          <section className="flex flex-col gap-3">
            <h2 className="font-headline text-lg font-semibold text-light-on-surface">2. Select vehicle</h2>
            {myVehicles.length === 0 ? (
              <div className="p-5 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant text-sm text-light-on-surface-variant">
                Add a vehicle in My Vehicles before creating a booking.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {myVehicles.map((v) => {
                  const selected = v.id === selectedVehicleId;
                  const VIcon = v.type === 'bike' ? Bike : Car;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => handleVehicleSwitch(v.id)}
                      className={`text-left p-4 rounded-xl border flex flex-col gap-1.5 min-h-[44px] ${
                        selected
                          ? 'bg-light-surface-container-lowest border-2 border-light-primary'
                          : 'bg-light-surface-container-lowest border-light-outline-variant hover:border-light-primary'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <VIcon className={`w-5 h-5 ${selected ? 'text-light-primary' : 'text-light-on-surface-variant'}`} />
                        {selected && <CheckCircle2 className="w-4 h-4 text-light-primary" />}
                      </div>
                      <span className="font-semibold text-sm text-light-on-surface">
                        {v.make} {v.model}
                      </span>
                      <span className="font-mono text-xs text-light-on-surface-variant tabular-nums">
                        {v.registrationNumber} · {v.odometer.toLocaleString('en-IN')} km
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* 3. Choose Services */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-lg font-semibold text-light-on-surface">3. Choose services</h2>
              <span className="text-xs text-light-on-surface-variant capitalize">
                {vehicle ? `${vehicle.type} catalogue` : 'Catalogue'}
              </span>
            </div>
            <div className="flex flex-col gap-2.5">
              {garageServices.map((svc) => {
                const checked = selectedServiceIds.includes(svc.id);
                return (
                  <label
                    key={svc.id}
                    className={`flex items-center justify-between gap-3 p-4 rounded-xl cursor-pointer min-h-[44px] transition-colors ${
                      checked
                        ? 'bg-light-surface-container-lowest border-2 border-light-primary'
                        : 'bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary/60'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleService(svc.id)}
                        className="mt-1 rounded border-light-outline text-light-primary focus:ring-light-primary"
                      />
                      <div>
                        <p className="text-sm font-semibold text-light-on-surface">{svc.name}</p>
                        <p className="text-xs text-light-on-surface-variant mt-0.5">
                          {svc.description} · {svc.durationMins} mins
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-sm font-semibold text-light-on-surface tabular-nums shrink-0">
                      {formatInr(svc.basePrice)}
                    </span>
                  </label>
                );
              })}
            </div>
          </section>

          {/* 4. Pick Date & Time Slot */}
          <section className="flex flex-col gap-3">
            <h2 className="font-headline text-lg font-semibold text-light-on-surface">4. Pick date & time slot</h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {DATES.map((d) => {
                const active = selectedDate === d.value;
                return (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => setSelectedDate(d.value)}
                    className={`min-h-[44px] px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                      active
                        ? 'border-2 border-light-primary bg-light-surface-container-low text-light-primary'
                        : 'border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:border-light-primary'
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>

            {isHoliday ? (
              <div className="p-4 rounded-xl bg-warning-container text-on-warning-container text-sm font-medium">
                {garage?.name} is closed on {selectedDate} (Garage Holiday). Select an alternative date.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {SLOTS.map((slot) => {
                  const used = bookings.filter(
                    (b) =>
                      b.garageId === selectedGarageId &&
                      b.date === selectedDate &&
                      b.slotTime === slot &&
                      b.status !== 'Cancelled' &&
                      b.status !== 'No-show'
                  ).length;
                  const capacity = garage?.baysCapacity ?? 3;
                  const openBays = Math.max(0, capacity - used);
                  const isFull = openBays === 0;
                  const active = selectedSlot === slot && !isFull;

                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={isFull}
                      onClick={() => setSelectedSlot(slot)}
                      className={`min-h-[56px] px-3 py-2 rounded-lg border flex flex-col items-start justify-center transition-colors ${
                        isFull
                          ? 'bg-light-surface-container-high border-light-outline-variant cursor-not-allowed opacity-70'
                          : active
                          ? 'border-2 border-light-primary bg-light-surface-container-lowest'
                          : 'border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary'
                      }`}
                    >
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          isFull
                            ? 'line-through text-light-on-surface-variant'
                            : active
                            ? 'text-light-primary'
                            : 'text-light-on-surface'
                        }`}
                      >
                        {slot}
                      </span>
                      <span
                        className={`text-[11px] mt-0.5 ${
                          isFull ? 'text-light-error' : 'text-light-secondary'
                        }`}
                      >
                        {isFull ? 'Slot full' : `${openBays} bay${openBays > 1 ? 's' : ''} open`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* 5. Notes */}
          <section className="flex flex-col gap-1.5">
            <label htmlFor="customer-booking-notes" className="text-xs font-semibold text-light-on-surface">
              Notes for mechanic (optional, max 500 chars)
            </label>
            <textarea
              id="customer-booking-notes"
              rows={3}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Mild vibration above 70 km/h on front left wheel"
              className="w-full px-3.5 py-2.5 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant text-sm focus:border-light-primary focus:outline-none"
            />
          </section>
        </div>

        {/* Right 4 cols: Booking Summary */}
        <aside className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 flex flex-col gap-4 sticky top-24">
          <h2 className="font-headline text-lg font-semibold text-light-on-surface">Booking summary</h2>

          <div className="flex flex-col gap-1 pb-3 border-b border-light-outline-variant">
            <span className="text-xs font-semibold text-light-on-surface-variant">Garage & vehicle</span>
            <span className="text-sm font-semibold text-light-on-surface">{garage?.name}</span>
            <span className="text-xs text-light-on-surface-variant">
              {vehicle ? `${vehicle.make} ${vehicle.model} (${vehicle.registrationNumber})` : 'No vehicle selected'}
            </span>
            <span className="font-mono text-xs text-light-secondary tabular-nums mt-1">
              {DATES.find((d) => d.value === selectedDate)?.label} · {selectedSlot}
            </span>
          </div>

          <div className="flex flex-col gap-2 pb-3 border-b border-light-outline-variant">
            <div className="flex items-center justify-between text-xs font-semibold text-light-on-surface-variant">
              <span>Selected services</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Clock className="w-3.5 h-3.5" /> {Math.floor(totalMins / 60)}h {totalMins % 60}m
              </span>
            </div>
            {pickedServices.length === 0 ? (
              <p className="text-xs text-light-on-surface-variant py-1">Select at least one service to see pricing.</p>
            ) : (
              pickedServices.map((s) => (
                <div key={s.id} className="flex items-center justify-between text-sm">
                  <span className="text-light-on-surface truncate pr-2">{s.name}</span>
                  <span className="font-mono text-xs font-medium tabular-nums shrink-0">{formatInr(s.basePrice)}</span>
                </div>
              ))
            )}
          </div>

          <div className="flex items-center justify-between">
            <span className="font-headline text-base font-semibold text-light-on-surface">Indicative total</span>
            <span className="font-headline text-2xl font-bold text-light-on-surface tabular-nums">
              {formatInr(indicativeTotal)}
            </span>
          </div>

          <p className="text-xs text-light-on-surface-variant">
            Indicative price — final bill may vary if spare parts are required (FR-SVC-05).
          </p>

          <button
            type="submit"
            disabled={isHoliday || pickedServices.length === 0 || !vehicle}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-light-primary text-light-on-primary text-sm font-semibold hover:bg-light-primary-container disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 transition-colors"
          >
            <CalendarPlus className="w-4 h-4" />
            <span>Confirm booking</span>
          </button>
        </aside>
      </form>
    </div>
  );
}
