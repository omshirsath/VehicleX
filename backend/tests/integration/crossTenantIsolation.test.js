import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { apiRequest, loginAs, startTestServer } from '../helpers/testServer.js';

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

test('Garage A Admin and Mechanic are strictly blocked (403 TENANT_MISMATCH) from Garage B endpoints and attempt is audited', async () => {
  const apexAdmin = await loginAs(srv.baseUrl, 'suresh@apexmotocare.in');
  const apexMech = await loginAs(srv.baseUrl, 'imran@apexmotocare.in');

  const crossEndpoints = [
    ['GET', '/api/v1/garages/garage-metro'],
    ['GET', '/api/v1/garages/garage-metro/jobs'],
    ['GET', '/api/v1/garages/garage-metro/bookings'],
    ['GET', '/api/v1/garages/garage-metro/customers?q=Amit'],
    ['GET', '/api/v1/garages/garage-metro/parts'],
    ['GET', '/api/v1/garages/garage-metro/invoices'],
    ['GET', '/api/v1/garages/garage-metro/payments'],
    ['GET', '/api/v1/garages/garage-metro/dashboard'],
    ['GET', '/api/v1/garages/garage-metro/reports/monthly'],
    ['GET', '/api/v1/garages/garage-metro/audit-logs'],
    ['GET', '/api/v1/garages/garage-metro/staff'],
  ];

  for (const [method, endpoint] of crossEndpoints) {
    const adminRes = await apiRequest(srv.baseUrl, endpoint, { method, token: apexAdmin.token });
    assert.equal(adminRes.status, 403, `Expected 403 for admin on ${endpoint}`);
    assert.equal(adminRes.json.code, 'TENANT_MISMATCH');

    const mechRes = await apiRequest(srv.baseUrl, endpoint, { method, token: apexMech.token });
    assert.equal(mechRes.status, 403, `Expected 403 for mechanic on ${endpoint}`);
    assert.equal(mechRes.json.code, 'TENANT_MISMATCH');
  }

  // Cross-garage job check-in & mechanic assignment blocked
  const assignRes = await apiRequest(srv.baseUrl, '/api/v1/garages/garage-metro/jobs/job-maw-101/assign', {
    method: 'PATCH',
    token: apexAdmin.token,
    body: { mechanicId: 'usr-imran' },
  });
  assert.equal(assignRes.status, 403);
  assert.equal(assignRes.json.code, 'TENANT_MISMATCH');

  // Garage B Admin trying to assign Garage A mechanic to Garage B job must also be rejected 403
  const metroAdmin = await loginAs(srv.baseUrl, 'rajesh@metroautoworks.in');
  const crossMechAssign = await apiRequest(
    srv.baseUrl,
    '/api/v1/garages/garage-metro/jobs/job-maw-101/assign',
    {
      method: 'PATCH',
      token: metroAdmin.token,
      body: { mechanicId: 'usr-imran' },
    }
  );
  assert.equal(crossMechAssign.status, 403);
  assert.equal(crossMechAssign.json.code, 'TENANT_MISMATCH');

  // Verify cross-tenant attempts were logged in Apex audit trail
  const auditRes = await apiRequest(srv.baseUrl, '/api/v1/garages/garage-apex/audit-logs', {
    token: apexAdmin.token,
  });
  assert.equal(auditRes.status, 200);
  assert.ok(
    auditRes.data.some((a) => a.action.includes('Cross-tenant access attempt blocked')),
    'Expected cross-tenant block to be audited'
  );
});

test('Garage Admin cannot access another garage vehicle history when customer visited multiple garages', async () => {
  const metroAdmin = await loginAs(srv.baseUrl, 'rajesh@metroautoworks.in');
  // veh-creta belongs to Amit Joshi who visited both Apex and Metro
  const metroHist = await apiRequest(
    srv.baseUrl,
    '/api/v1/vehicles/veh-creta/history?garageId=garage-metro',
    { token: metroAdmin.token }
  );
  assert.equal(metroHist.status, 200);
  assert.ok(metroHist.data.history.every((h) => h.garageId === 'garage-metro'));

  // Requesting Apex history from Metro admin fails 403
  const crossHist = await apiRequest(
    srv.baseUrl,
    '/api/v1/vehicles/veh-creta/history?garageId=garage-apex',
    { token: metroAdmin.token }
  );
  assert.equal(crossHist.status, 403);
  assert.equal(crossHist.json.code, 'TENANT_MISMATCH');

  // Metro Admin cannot edit unlinked Apex customer (cust-rohan) or their vehicle (veh-i20)
  const crossCustEdit = await apiRequest(
    srv.baseUrl,
    '/api/v1/garages/garage-metro/customers/cust-rohan',
    { method: 'PATCH', token: metroAdmin.token, body: { internalNote: 'Unauthorized probe' } }
  );
  assert.equal(crossCustEdit.status, 403);
  assert.equal(crossCustEdit.json.code, 'TENANT_MISMATCH');

  const crossVehEdit = await apiRequest(
    srv.baseUrl,
    '/api/v1/vehicles/veh-i20',
    { method: 'PATCH', token: metroAdmin.token, body: { odometer: 99999 } }
  );
  assert.equal(crossVehEdit.status, 403);
  assert.equal(crossVehEdit.json.code, 'TENANT_MISMATCH');
});
