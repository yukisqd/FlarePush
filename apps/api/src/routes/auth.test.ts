import { describe, expect, it } from 'bun:test';
import { app } from '../index';
import { db, users } from '../db';
import { eq } from 'drizzle-orm';

describe('Auth Routes (Integration)', () => {
  const testEmail = 'integration-admin@flarepush.internal';
  const testPassword = 'TestPassword123!';

  // Helper to ensure test user exists in DB
  const ensureTestUser = async () => {
    const existing = await db.select().from(users).where(eq(users.email, testEmail));
    if (existing.length === 0) {
      const hash = await Bun.password.hash(testPassword);
      await db.insert(users).values({
        email: testEmail,
        passwordHash: hash,
        role: 'admin',
      });
    }
  };

  it('POST /api/v1/auth/login - rejects invalid request schema with 422', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'not-an-email', password: '123' }),
      })
    );

    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(json.issues)).toBe(true);
  });

  it('POST /api/v1/auth/login - rejects wrong password with 401', async () => {
    await ensureTestUser();

    const res = await app.handle(
      new Request('http://localhost/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testEmail, password: 'WrongPassword123' }),
      })
    );

    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('POST /api/v1/auth/login - returns 200 and JWT on valid credentials', async () => {
    await ensureTestUser();

    const res = await app.handle(
      new Request('http://localhost/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testEmail, password: testPassword }),
      })
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.token).toBeDefined();
    expect(json.user.email).toBe(testEmail);
    expect(json.user.role).toBe('admin');
  });

  it('GET /api/v1/auth/me - requires Bearer token and returns profile', async () => {
    await ensureTestUser();

    // 1. Without token -> 401
    const unauthRes = await app.handle(new Request('http://localhost/api/v1/auth/me'));
    expect(unauthRes.status).toBe(401);

    // 2. Login to get token
    const loginRes = await app.handle(
      new Request('http://localhost/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testEmail, password: testPassword }),
      })
    );
    const { token } = await loginRes.json();

    // 3. With token -> 200
    const authRes = await app.handle(
      new Request('http://localhost/api/v1/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      })
    );
    expect(authRes.status).toBe(200);
    const profile = await authRes.json();
    expect(profile.user.email).toBe(testEmail);
  });

  it('POST /api/v1/auth/logout - returns ok: true', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/auth/logout', {
        method: 'POST',
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
  });
});
