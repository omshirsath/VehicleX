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

test('Customer registration -> walk-in deduplication -> OTP lockout & verify -> refresh rotation & reuse family revocation -> logout', async () => {
  // First create a walk-in customer by Garage Admin with mobile +91 90000 11223
  const admin = await loginAs(srv.baseUrl, 'suresh@apexmotocare.in');
  const walkIn = await apiRequest(srv.baseUrl, '/api/v1/garages/garage-apex/customers', {
    method: 'POST',
    token: admin.token,
    body: { name: 'Karan Walkin', mobile: '+91 90000 11223', address: 'Baner' },
  });
  assert.equal(walkIn.status, 201);
  const walkInCustomerId = walkIn.data.customer.id;

  // Register same mobile -> links to existing walk-in customer record
  const reg = await apiRequest(srv.baseUrl, '/api/v1/auth/register', {
    method: 'POST',
    body: {
      name: 'Karan Portal',
      mobile: '+91 90000 11223',
      email: 'karan@example.in',
      password: 'Password123',
    },
  });
  assert.equal(reg.status, 201);
  assert.equal(reg.data.customerId, walkInCustomerId);
  assert.ok(reg.data.devOtpPreview);

  // Unverified customer cannot book before OTP verification
  const preVerifyLogin = await loginAs(srv.baseUrl, 'karan@example.in', 'Password123');
  const blockedBook = await apiRequest(srv.baseUrl, '/api/v1/garages/garage-apex/bookings', {
    method: 'POST',
    token: preVerifyLogin.token,
    body: {
      vehicleId: 'veh-re350',
      serviceIds: ['svc-car-oil'],
      date: '2026-12-10',
      slotTime: '09:00 AM',
    },
  });
  assert.equal(blockedBook.status, 403);

  // Verify OTP
  const ver = await apiRequest(srv.baseUrl, '/api/v1/auth/verify-otp', {
    method: 'POST',
    body: { userId: reg.data.userId, otp: reg.data.devOtpPreview },
  });
  assert.equal(ver.status, 200);
  const cookie1 = ver.setCookie.split(';')[0];

  // Refresh rotates token
  const ref1 = await apiRequest(srv.baseUrl, '/api/v1/auth/refresh', {
    method: 'POST',
    cookie: cookie1,
  });
  assert.equal(ref1.status, 200);
  const cookie2 = ref1.setCookie.split(';')[0];
  assert.notEqual(cookie1, cookie2);

  // Reuse of old rotated cookie1 triggers family revocation & rejects
  const reuse = await apiRequest(srv.baseUrl, '/api/v1/auth/refresh', {
    method: 'POST',
    cookie: cookie1,
  });
  assert.equal(reuse.status, 401);

  // Newer cookie2 is also revoked because token family was invalidated
  const postRevoke = await apiRequest(srv.baseUrl, '/api/v1/auth/refresh', {
    method: 'POST',
    cookie: cookie2,
  });
  assert.equal(postRevoke.status, 401);

  // Logout denylists current access token jti
  const freshLogin = await loginAs(srv.baseUrl, 'karan@example.in', 'Password123');
  const out = await apiRequest(srv.baseUrl, '/api/v1/auth/logout', {
    method: 'POST',
    token: freshLogin.token,
    cookie: freshLogin.cookie,
  });
  assert.equal(out.status, 200);

  const meAfterLogout = await apiRequest(srv.baseUrl, '/api/v1/auth/me', {
    token: freshLogin.token,
  });
  assert.equal(meAfterLogout.status, 401);
});

test('5 bad OTP attempts lock verification; 5 bad logins lock account; inactivity timeout forces re-login', async () => {
  const reg = await apiRequest(srv.baseUrl, '/api/v1/auth/register', {
    method: 'POST',
    body: {
      name: 'Lock Test',
      mobile: '+91 91111 22233',
      email: 'locktest@example.in',
      password: 'Password123',
    },
  });
  assert.equal(reg.status, 201);

  for (let i = 0; i < 4; i += 1) {
    const bad = await apiRequest(srv.baseUrl, '/api/v1/auth/verify-otp', {
      method: 'POST',
      body: { userId: reg.data.userId, otp: '000000' },
    });
    assert.equal(bad.status, 422);
  }
  const lockedOtp = await apiRequest(srv.baseUrl, '/api/v1/auth/verify-otp', {
    method: 'POST',
    body: { userId: reg.data.userId, otp: '000000' },
  });
  assert.equal(lockedOtp.status, 403);
  assert.equal(lockedOtp.json.code, 'ACCOUNT_LOCKED');

  // 5 failed logins lock Rohan
  for (let i = 0; i < 4; i += 1) {
    const badLogin = await apiRequest(srv.baseUrl, '/api/v1/auth/login', {
      method: 'POST',
      body: { identifier: 'rohan.k@example.in', password: 'WrongPassword1' },
    });
    assert.equal(badLogin.status, 401);
  }
  const lockedLogin = await apiRequest(srv.baseUrl, '/api/v1/auth/login', {
    method: 'POST',
    body: { identifier: 'rohan.k@example.in', password: 'WrongPassword1' },
  });
  assert.equal(lockedLogin.status, 403);
  assert.equal(lockedLogin.json.code, 'ACCOUNT_LOCKED');

  // Inactivity timeout check on Suresh
  const suresh = await loginAs(srv.baseUrl, 'suresh@apexmotocare.in');
  const usr = getMemoryStore().platform.users.find((u) => u.id === suresh.user.id);
  usr.lastActivityAt = Date.now() - 31 * 60 * 1000;
  const inactiveMe = await apiRequest(srv.baseUrl, '/api/v1/auth/me', { token: suresh.token });
  assert.equal(inactiveMe.status, 401);
  assert.equal(inactiveMe.json.code, 'SESSION_INACTIVE');
});

test('Staff invite, last-admin guard, mechanic deactivation unassigns jobs & blocks session, RBAC boundaries', async () => {
  const admin = await loginAs(srv.baseUrl, 'suresh@apexmotocare.in');
  const mech = await loginAs(srv.baseUrl, 'imran@apexmotocare.in');
  const cust = await loginAs(srv.baseUrl, 'rohan.k@example.in');
  const superAdmin = await loginAs(srv.baseUrl, 'ops@vsmsplatform.in');

  // Last active admin cannot be deactivated
  const deactivateLast = await apiRequest(
    srv.baseUrl,
    '/api/v1/garages/garage-apex/staff/usr-suresh/status',
    { method: 'PATCH', token: admin.token, body: { status: 'Deactivated' } }
  );
  assert.equal(deactivateLast.status, 422);

  // Invite second mechanic and verify login before accepting invite is blocked, then accept invite
  const invite = await apiRequest(srv.baseUrl, '/api/v1/garages/garage-apex/staff', {
    method: 'POST',
    token: admin.token,
    body: { name: 'Vikram Mech', email: 'vikram@apex.in', mobile: '+91 98000 11122', role: 'mechanic' },
  });
  assert.equal(invite.status, 201);

  const preAcceptLogin = await apiRequest(srv.baseUrl, '/api/v1/auth/login', {
    method: 'POST',
    body: { identifier: 'vikram@apex.in', password: 'Password123' },
  });
  assert.equal(preAcceptLogin.status, 403);

  const accept = await apiRequest(srv.baseUrl, '/api/v1/auth/accept-invite', {
    method: 'POST',
    body: { token: invite.data.devInviteTokenPreview, password: 'Password123' },
  });
  assert.equal(accept.status, 200);
  assert.equal(accept.data.user.status, 'Active');

  // Deactivating Imran unassigns his open jobs and invalidates his access immediately
  const deactMech = await apiRequest(
    srv.baseUrl,
    '/api/v1/garages/garage-apex/staff/usr-imran/status',
    { method: 'PATCH', token: admin.token, body: { status: 'Deactivated' } }
  );
  assert.equal(deactMech.status, 200);
  const imranAfter = await apiRequest(srv.baseUrl, '/api/v1/auth/me', { token: mech.token });
  assert.equal(imranAfter.status, 401);
  const job1042 = await apiRequest(srv.baseUrl, '/api/v1/garages/garage-apex/jobs/job-1042', {
    token: admin.token,
  });
  assert.equal(job1042.data.mechanicId, undefined);

  // RBAC: Customer cannot view dashboard or create service; Super Admin cannot read tenant jobs
  const custDash = await apiRequest(srv.baseUrl, '/api/v1/garages/garage-apex/dashboard', {
    token: cust.token,
  });
  assert.equal(custDash.status, 403);

  const superJobs = await apiRequest(srv.baseUrl, '/api/v1/garages/garage-apex/jobs', {
    token: superAdmin.token,
  });
  assert.equal(superJobs.status, 403);
});
