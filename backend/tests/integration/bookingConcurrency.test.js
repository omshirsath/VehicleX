import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { apiRequest, loginAs, startTestServer } from '../helpers/testServer.js';
import { getMemoryStore } from '../../src/repositories/memoryStore.js';

let srv;

before(async () => {
  srv = await startTestServer();
});

beforeEach(() => {
  srv.reset();
});

after(async () => {
  await srv.close();
});

test('Atomic concurrent booking exhaustion lets only remaining capacity succeed and offers alternatives on 409', async () => {
  const rohan = await loginAs(srv.baseUrl, 'rohan.k@example.in');
  const meera = await loginAs(srv.baseUrl, 'meera.nair@example.in');

  // garage-metro has baysCapacity = 2; 2026-12-15 11:00 AM starts at 0 booked
  // Pre-fill 1 booking by Amit
  const admin = await loginAs(srv.baseUrl, 'rajesh@metroautoworks.in');
  const b1 = await apiRequest(srv.baseUrl, '/api/v1/garages/garage-metro/bookings', {
    method: 'POST',
    token: admin.token,
    body: {
      customerId: 'cust-amit',
      vehicleId: 'veh-creta',
      serviceIds: ['svc-metro-car'],
      date: '2026-12-15',
      slotTime: '11:00 AM',
    },
  });
  assert.equal(b1.status, 201);

  // Concurrent race between Rohan & Meera for the 1 remaining bay
  const [resA, resB] = await Promise.all([
    apiRequest(srv.baseUrl, '/api/v1/garages/garage-metro/bookings', {
      method: 'POST',
      token: rohan.token,
      body: {
        vehicleId: 'veh-re350',
        serviceIds: ['svc-metro-car'],
        date: '2026-12-15',
        slotTime: '11:00 AM',
      },
    }),
    apiRequest(srv.baseUrl, '/api/v1/garages/garage-metro/bookings', {
      method: 'POST',
      token: meera.token,
      body: {
        vehicleId: 'veh-city',
        serviceIds: ['svc-metro-car'],
        date: '2026-12-15',
        slotTime: '11:00 AM',
      },
    }),
  ]);

  const statuses = [resA.status, resB.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [201, 409]);

  const failed = resA.status === 409 ? resA : resB;
  assert.equal(failed.json.code, 'SLOT_UNAVAILABLE');
  assert.ok(Array.isArray(failed.json.details.alternativeSlots));
  assert.ok(!failed.json.details.alternativeSlots.includes('11:00 AM'));
});

test('Booking idempotency, holiday check, reschedule cutoff + admin override, and idempotent cancel releasing slot', async () => {
  const rohan = await loginAs(srv.baseUrl, 'rohan.k@example.in');
  const admin = await loginAs(srv.baseUrl, 'suresh@apexmotocare.in');

  // Holiday blocked (2026-12-25 is holiday on garage-apex)
  const holidayRes = await apiRequest(srv.baseUrl, '/api/v1/garages/garage-apex/bookings', {
    method: 'POST',
    token: rohan.token,
    body: {
      vehicleId: 'veh-re350',
      serviceIds: ['svc-bike-periodic'],
      date: '2026-12-25',
      slotTime: '09:00 AM',
    },
  });
  assert.equal(holidayRes.status, 422);

  // Idempotent creation
  const b1 = await apiRequest(srv.baseUrl, '/api/v1/garages/garage-apex/bookings', {
    method: 'POST',
    token: rohan.token,
    headers: { 'Idempotency-Key': 'idem-bkg-1' },
    body: {
      vehicleId: 'veh-re350',
      serviceIds: ['svc-bike-periodic'],
      date: '2026-12-20',
      slotTime: '09:00 AM',
    },
  });
  assert.equal(b1.status, 201);

  const b1Replay = await apiRequest(srv.baseUrl, '/api/v1/garages/garage-apex/bookings', {
    method: 'POST',
    token: rohan.token,
    headers: { 'Idempotency-Key': 'idem-bkg-1' },
    body: {
      vehicleId: 'veh-re350',
      serviceIds: ['svc-bike-periodic'],
      date: '2026-12-20',
      slotTime: '09:00 AM',
    },
  });
  assert.equal(b1Replay.status, 200);
  assert.equal(b1Replay.data.id, b1.data.id);

  // Simulate booking within 1 hour of start -> Customer reschedule blocked, Admin override allowed
  const soonIst = new Date(Date.now() + 45 * 60 * 1000 + (5 * 60 + 30) * 60 * 1000);
  const y = soonIst.getUTCFullYear();
  const m = String(soonIst.getUTCMonth() + 1).padStart(2, '0');
  const d = String(soonIst.getUTCDate()).padStart(2, '0');
  const h24 = soonIst.getUTCHours();
  const min = String(soonIst.getUTCMinutes()).padStart(2, '0');
  const dp = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const storedBooking = getMemoryStore().tenant.bookings.find((x) => x.id === b1.data.id);
  storedBooking.date = `${y}-${m}-${d}`;
  storedBooking.slotTime = `${String(h12).padStart(2, '0')}:${min} ${dp}`;

  const custResched = await apiRequest(
    srv.baseUrl,
    `/api/v1/garages/garage-apex/bookings/${b1.data.id}/reschedule`,
    {
      method: 'PATCH',
      token: rohan.token,
      body: { date: '2026-12-21', slotTime: '11:00 AM' },
    }
  );
  assert.equal(custResched.status, 422);

  const adminResched = await apiRequest(
    srv.baseUrl,
    `/api/v1/garages/garage-apex/bookings/${b1.data.id}/reschedule`,
    {
      method: 'PATCH',
      token: admin.token,
      body: { date: '2026-12-21', slotTime: '11:00 AM', overrideReason: 'Customer called reception' },
    }
  );
  assert.equal(adminResched.status, 200);
  assert.equal(adminResched.data.slotTime, '11:00 AM');

  // Idempotent cancel
  const cancel1 = await apiRequest(
    srv.baseUrl,
    `/api/v1/garages/garage-apex/bookings/${b1.data.id}/cancel`,
    { method: 'POST', token: rohan.token, body: { reason: 'Travelling out of station' } }
  );
  assert.equal(cancel1.status, 200);
  assert.equal(cancel1.data.status, 'Cancelled');

  const cancel2 = await apiRequest(
    srv.baseUrl,
    `/api/v1/garages/garage-apex/bookings/${b1.data.id}/cancel`,
    { method: 'POST', token: rohan.token, body: { reason: 'Travelling out of station' } }
  );
  assert.equal(cancel2.status, 200);
  assert.equal(cancel2.data.status, 'Cancelled');

  // Verify slot availability includes frontend slots (12:30 PM IST, 05:00 PM IST)
  const slotsRes = await apiRequest(
    srv.baseUrl,
    '/api/v1/garages/garage-apex/bookings/slots?date=2026-12-20',
    { token: rohan.token }
  );
  assert.equal(slotsRes.status, 200);
  const slotTimes = slotsRes.data.slots.map((s) => s.slotTime);
  assert.ok(slotTimes.includes('12:30 PM IST'));
  assert.ok(slotTimes.includes('05:00 PM IST'));
});
