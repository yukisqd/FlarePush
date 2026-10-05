import { describe, expect, it, beforeAll } from 'bun:test';
import { app } from '../index';
import { db, users, firebaseApps } from '../db';
import { eq } from 'drizzle-orm';

describe('Device Routes (Integration)', () => {
  const adminEmail = 'device-admin@flarepush.internal';
  const adminPassword = 'AdminPassword123!';
  let authToken = '';
  let testAppId = '';

  beforeAll(async () => {
    // 1. Ensure admin user exists and login
    const existingUser = await db.select().from(users).where(eq(users.email, adminEmail));
    if (existingUser.length === 0) {
      const hash = await Bun.password.hash(adminPassword);
      await db.insert(users).values({
        email: adminEmail,
        passwordHash: hash,
        role: 'admin',
      });
    }

    const loginRes = await app.handle(
      new Request('http://localhost/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminEmail, password: adminPassword }),
      })
    );
    const loginJson = await loginRes.json();
    authToken = loginJson.token;

    // 2. Ensure a test Firebase app exists
    const projId = `dev-test-proj-${Date.now()}`;
    const [createdApp] = await db
      .insert(firebaseApps)
      .values({
        name: 'Device Test App',
        firebaseProjectId: projId,
        credentialsEncrypted: 'mock:enc:data',
        isActive: true,
      })
      .returning();
    testAppId = createdApp.id;
  });

  it('GET /api/v1/devices - rejects unauthenticated requests with 401', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/devices?appId=${testAppId}`, {
        method: 'GET',
      })
    );
    expect(res.status).toBe(401);
  });

  it('POST /api/v1/devices/register - rejects unauthenticated requests with 401', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/devices/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appId: testAppId,
          token: 'fcm_token_unauth_probe_1234567890',
          platform: 'android',
        }),
      })
    );
    expect(res.status).toBe(401);
  });

  it('DELETE /api/v1/devices/:id - rejects unauthenticated requests with 401', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/devices/00000000-0000-0000-0000-000000000000', {
        method: 'DELETE',
      })
    );
    expect(res.status).toBe(401);
  });

  it('GET /api/v1/devices - rejects invalid platform with 422', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/devices?appId=${testAppId}&platform=windows_phone`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      })
    );

    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.error.code).toBe('VALIDATION_ERROR');
  });

  let createdDeviceId = '';
  const rawToken = 'fcm_token_abcdef1234567890_test_device_token';

  it('POST /api/v1/devices/register - successfully registers device and masks token', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/devices/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          appId: testAppId,
          token: rawToken,
          platform: 'android',
          metadata: { deviceModel: 'Pixel 8' },
        }),
      })
    );

    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.device).toBeDefined();
    expect(json.device.id).toBeDefined();
    expect(json.device.appId).toBe(testAppId);
    expect(json.device.platform).toBe('android');
    // Security check: Masked token must be **** + last 6
    expect(json.device.maskedToken).toBe('****' + rawToken.slice(-6));
    expect(json.device.token).toBeUndefined(); // Raw token never in DTO

    createdDeviceId = json.device.id;
  });

  it('POST /api/v1/devices/register - upserts existing token for same app without error', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/devices/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          appId: testAppId,
          token: rawToken,
          platform: 'android',
          metadata: { deviceModel: 'Pixel 8 Pro (Updated)' },
        }),
      })
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.device.id).toBe(createdDeviceId);
    expect(json.device.maskedToken).toBe('****' + rawToken.slice(-6));
  });

  it('POST /api/v1/devices/register - rejects short token with 422', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/devices/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          appId: testAppId,
          token: 'short',
          platform: 'android',
        }),
      })
    );

    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/v1/devices/register - rejects invalid platform with 422', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/devices/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          appId: testAppId,
          token: 'valid_length_token_1234567890',
          platform: 'windows_phone',
        }),
      })
    );

    expect(res.status).toBe(422);
  });

  it('GET /api/v1/devices - rejects missing appId query param with 422', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/devices', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      })
    );

    expect(res.status).toBe(422);
  });

  it('GET /api/v1/devices?appId= - lists devices with masked tokens and total count', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/devices?appId=${testAppId}&limit=10&offset=0`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      })
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(Array.isArray(json.devices)).toBe(true);
    expect(json.total).toBeGreaterThanOrEqual(1);

    const found = json.devices.find((d: any) => d.id === createdDeviceId);
    expect(found).toBeDefined();
    expect(found.maskedToken).toBe('****' + rawToken.slice(-6));
    expect(found.token).toBeUndefined();
  });

  it('DELETE /api/v1/devices/:id - deletes device token', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/devices/${createdDeviceId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      })
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
  });

  it('DELETE /api/v1/devices/:id - returns 404 for already deleted or non-existent device', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/devices/${createdDeviceId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      })
    );

    expect(res.status).toBe(404);
  });
});
