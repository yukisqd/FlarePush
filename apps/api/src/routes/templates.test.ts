import { describe, expect, it, beforeAll } from 'bun:test';
import { app } from '../index';
import { db, users, firebaseApps } from '../db';
import { eq } from 'drizzle-orm';
import { CreateNotificationRequestSchema } from '@flare/shared';

describe('Template Routes (Integration)', () => {
  const adminEmail = 'template-admin@flarepush.internal';
  const adminPassword = 'AdminPassword123!';
  let authToken = '';
  let appId = '';

  const authHeaders = () => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${authToken}`,
  });

  beforeAll(async () => {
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

    const [created] = await db
      .insert(firebaseApps)
      .values({
        name: 'Template Test App',
        firebaseProjectId: `template-proj-${Date.now()}`,
        credentialsEncrypted: 'mock:enc:template',
        isActive: true,
      })
      .returning();
    appId = created.id;
  });

  it('POST /api/v1/templates - rejects unauthenticated requests with 401', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'X', title: 'Y', body: 'Z' }),
      })
    );
    expect(res.status).toBe(401);
  });

  it('POST /api/v1/templates - rejects empty name with 422', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/templates', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ name: '', title: 'Hello', body: 'World' }),
      })
    );
    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.error.code).toBe('VALIDATION_ERROR');
  });

  let templateId = '';

  it('POST /api/v1/templates - creates a template with 201', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/templates', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          name: 'Black Friday',
          title: 'Flash Sale Alert',
          body: 'Enjoy 50% discount today!',
          imageUrl: 'https://images.flarepush.internal/sale.png',
          data: { campaign: 'black_friday' },
        }),
      })
    );
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.template.id).toBeDefined();
    expect(json.template.name).toBe('Black Friday');
    expect(json.template.title).toBe('Flash Sale Alert');
    expect(json.template.data).toEqual({ campaign: 'black_friday' });
    templateId = json.template.id;
  });

  it('GET /api/v1/templates - lists templates with pagination', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/templates?limit=10', {
        method: 'GET',
        headers: { Authorization: `Bearer ${authToken}` },
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(Array.isArray(json.templates)).toBe(true);
    expect(json.total).toBeGreaterThanOrEqual(1);
    expect(json.templates.find((t: any) => t.id === templateId)).toBeDefined();
  });

  it('GET /api/v1/templates/:id - returns the template', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/templates/${templateId}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${authToken}` },
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.template.id).toBe(templateId);
  });

  it('PATCH /api/v1/templates/:id - updates title and template loads into notification shape', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/templates/${templateId}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ title: 'Mega Sale Alert' }),
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.template.title).toBe('Mega Sale Alert');

    // Loaded template fields must satisfy the notification composer payload shape
    const detailRes = await app.handle(
      new Request(`http://localhost/api/v1/templates/${templateId}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${authToken}` },
      })
    );
    const detail = await detailRes.json();
    const composerPayload = {
      title: detail.template.title,
      body: detail.template.body,
      imageUrl: detail.template.imageUrl,
      data: detail.template.data,
      appIds: [appId],
    };
    const parsed = CreateNotificationRequestSchema.safeParse(composerPayload);
    expect(parsed.success).toBe(true);
  });

  it('DELETE /api/v1/templates/:id - deletes, then GET returns 404', async () => {
    const delRes = await app.handle(
      new Request(`http://localhost/api/v1/templates/${templateId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      })
    );
    expect(delRes.status).toBe(200);

    const getRes = await app.handle(
      new Request(`http://localhost/api/v1/templates/${templateId}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${authToken}` },
      })
    );
    expect(getRes.status).toBe(404);
    const json = await getRes.json();
    expect(json.error.code).toBe('NOT_FOUND');
  });

  it('GET /api/v1/templates/:id - returns 404 for unknown id', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/templates/00000000-0000-0000-0000-000000000000', {
        method: 'GET',
        headers: { Authorization: `Bearer ${authToken}` },
      })
    );
    expect(res.status).toBe(404);
  });
});
