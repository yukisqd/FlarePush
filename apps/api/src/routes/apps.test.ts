import { describe, expect, it, beforeAll } from 'bun:test';
import { app } from '../index';
import { db, users } from '../db';
import { eq } from 'drizzle-orm';

describe('App Routes (Integration)', () => {
  const adminEmail = 'app-admin@flarepush.internal';
  const adminPassword = 'AdminPassword123!';
  let authToken = '';

  const mockServiceAccount = {
    type: 'service_account',
    project_id: `test-proj-${Date.now()}`,
    private_key: '-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkqhkiG9w0BAQEFAASC\n-----END PRIVATE KEY-----\n',
    client_email: `firebase-admin@test-proj-${Date.now()}.iam.gserviceaccount.com`,
  };

  beforeAll(async () => {
    // Ensure admin user exists and get token
    const existing = await db.select().from(users).where(eq(users.email, adminEmail));
    if (existing.length === 0) {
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
  });

  it('GET /api/v1/apps - rejects unauthenticated requests with 401', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/apps', {
        method: 'GET',
      })
    );
    expect(res.status).toBe(401);
  });

  let createdAppId = '';

  it('POST /api/v1/apps - successfully registers a new Firebase project', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/apps', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          name: 'Flare Push Integration Test',
          serviceAccountJson: JSON.stringify(mockServiceAccount),
        }),
      })
    );

    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.app).toBeDefined();
    expect(json.app.name).toBe('Flare Push Integration Test');
    expect(json.app.firebaseProjectId).toBe(mockServiceAccount.project_id);
    expect(json.app.isActive).toBe(true);
    expect(json.app.credentialsEncrypted).toBeUndefined(); // Never leak encrypted credentials or secrets
    expect(json.app.private_key).toBeUndefined();

    createdAppId = json.app.id;
  });

  it('POST /api/v1/apps - rejects duplicate project ID with 409', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/apps', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          name: 'Duplicate Project',
          serviceAccountJson: JSON.stringify(mockServiceAccount),
        }),
      })
    );

    expect(res.status).toBe(409);
    const json = await res.json();
    expect(json.error.code).toBe('CONFLICT');
  });

  it('POST /api/v1/apps - rejects invalid service account JSON with 422', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/apps', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          name: 'Invalid SA App',
          serviceAccountJson: '{"invalid": true}',
        }),
      })
    );

    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /api/v1/apps - returns array of apps including the created app', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/apps', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      })
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(Array.isArray(json.apps)).toBe(true);
    const found = json.apps.find((a: any) => a.id === createdAppId);
    expect(found).toBeDefined();
    expect(found.credentialsEncrypted).toBeUndefined();
  });

  it('GET /api/v1/apps/:id - retrieves single app details', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/apps/${createdAppId}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      })
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.app.id).toBe(createdAppId);
    expect(json.app.name).toBe('Flare Push Integration Test');
  });

  it('PATCH /api/v1/apps/:id - updates app name and deactivates app', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/apps/${createdAppId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          name: 'Updated App Name',
          isActive: false,
        }),
      })
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.app.name).toBe('Updated App Name');
    expect(json.app.isActive).toBe(false);
  });

  it('PATCH /api/v1/apps/:id - toggles app back to active', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/apps/${createdAppId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          isActive: true,
        }),
      })
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.app.isActive).toBe(true);
  });

  it('GET /api/v1/apps/:id - returns 404 for non-existent app ID', async () => {
    const nonExistentId = '00000000-0000-0000-0000-000000000000';
    const res = await app.handle(
      new Request(`http://localhost/api/v1/apps/${nonExistentId}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      })
    );

    expect(res.status).toBe(404);
    const json = await res.json();
    expect(json.error.code).toBe('NOT_FOUND');
  });
});
