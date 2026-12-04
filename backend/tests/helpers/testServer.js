import { createApp } from '../../src/app.js';
import { connectDatabase } from '../../src/config/database.js';
import { initMemoryStore } from '../../src/repositories/memoryStore.js';

export async function startTestServer() {
  process.env.STORAGE_DRIVER = 'memory';
  process.env.NODE_ENV = 'test';
  await connectDatabase({ seed: true });
  initMemoryStore({ seed: true });

  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    baseUrl,
    reset() {
      initMemoryStore({ seed: true });
    },
    async close() {
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

export async function apiRequest(baseUrl, path, { method = 'GET', token, body, headers = {}, cookie } = {}) {
  const reqHeaders = { ...headers };
  if (token) reqHeaders.Authorization = `Bearer ${token}`;
  if (cookie) reqHeaders.Cookie = cookie;
  if (body !== undefined && !reqHeaders['Content-Type']) {
    reqHeaders['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: reqHeaders,
    body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
  });

  const setCookie = res.headers.get('set-cookie');
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/pdf')) {
    const buf = Buffer.from(await res.arrayBuffer());
    return { status: res.status, headers: res.headers, setCookie, buffer: buf, data: null };
  }
  if (contentType.includes('text/csv')) {
    const text = await res.text();
    return { status: res.status, headers: res.headers, setCookie, text, data: null };
  }
  const json = await res.json().catch(() => null);
  return { status: res.status, headers: res.headers, setCookie, json, data: json?.data };
}

export async function loginAs(baseUrl, identifier, password = 'Password123') {
  const res = await apiRequest(baseUrl, '/api/v1/auth/login', {
    method: 'POST',
    body: { identifier, password },
  });
  if (res.status !== 200) {
    throw new Error(`Login failed for ${identifier}: ${res.status} ${JSON.stringify(res.json)}`);
  }
  const cookiePair = res.setCookie ? res.setCookie.split(';')[0] : '';
  return {
    token: res.data.accessToken,
    user: res.data.user,
    cookie: cookiePair,
  };
}
