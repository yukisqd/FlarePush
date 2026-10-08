import { describe, expect, it, beforeAll, afterEach, afterAll, mock } from 'bun:test';
import { app } from '../index';
import { db, users } from '../db';
import { eq } from 'drizzle-orm';
import { uploadService, type StorageWriter } from '../services/upload.service';

describe('Upload Routes (Integration, S3 mocked)', () => {
  const adminEmail = 'upload-admin@flarepush.internal';
  const adminPassword = 'AdminPassword123!';
  let authToken = '';

  const putCalls: Array<{ key: string; size: number; contentType: string }> = [];
  const mockWriter: StorageWriter = {
    putObject: mock(async (key: string, bytes: Uint8Array, contentType: string) => {
      putCalls.push({ key, size: bytes.byteLength, contentType });
    }),
    deleteObject: mock(async (_key: string) => {}),
  };

  beforeAll(async () => {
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

    uploadService.setStorageWriter(mockWriter);
    uploadService.setConfig({
      endpoint: 'https://s3.example.com',
      bucket: 'flarepush-test',
      accessKeyId: 'test-key',
      secretAccessKey: 'test-secret',
      region: 'us-east-1',
    });
  });

  afterEach(() => {
    putCalls.length = 0;
  });

  afterAll(() => {
    uploadService.setStorageWriter(undefined);
    uploadService.setConfig(undefined);
  });

  function multipartRequest(file: File | null, withAuth: boolean) {
    const form = new FormData();
    if (file) form.append('file', file);
    const headers: Record<string, string> = {};
    if (withAuth) headers.Authorization = `Bearer ${authToken}`;
    return new Request('http://localhost/api/v1/upload/image', {
      method: 'POST',
      headers,
      body: form,
    });
  }

  function multipartRequestWithExpiry(file: File | null, expiryValue: unknown, withAuth: boolean) {
    const form = new FormData();
    if (file) form.append('file', file);
    if (expiryValue !== undefined) {
      if (expiryValue instanceof File) {
        form.append('expiresInHours', expiryValue);
      } else {
        form.append('expiresInHours', String(expiryValue));
      }
    }
    const headers: Record<string, string> = {};
    if (withAuth) headers.Authorization = `Bearer ${authToken}`;
    return new Request('http://localhost/api/v1/upload/image', {
      method: 'POST',
      headers,
      body: form,
    });
  }

  it('POST /api/v1/upload/image - rejects unauthenticated requests with 401', async () => {
    const png = new File([new Uint8Array([137, 80, 78, 71])], 'a.png', {
      type: 'image/png',
    });
    const res = await app.handle(multipartRequest(png, false));
    expect(res.status).toBe(401);
    expect(putCalls.length).toBe(0);
  });

  it('POST /api/v1/upload/image - rejects missing file with 422', async () => {
    const res = await app.handle(multipartRequest(null, true));
    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.error.code).toBe('VALIDATION_ERROR');
    expect(putCalls.length).toBe(0);
  });

  it('POST /api/v1/upload/image - rejects disallowed mime with 422 before S3', async () => {
    const exe = new File([new Uint8Array([77, 90])], 'evil.exe', {
      type: 'application/x-msdownload',
    });
    const res = await app.handle(multipartRequest(exe, true));
    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.error.code).toBe('VALIDATION_ERROR');
    expect(putCalls.length).toBe(0);
  });

  it('POST /api/v1/upload/image - uploads valid tiny png and returns 200 { url }', async () => {
    const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const png = new File([bytes], 'tiny.png', { type: 'image/png' });
    const res = await app.handle(multipartRequest(png, true));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(typeof json.url).toBe('string');
    expect(() => new URL(json.url)).not.toThrow();
    expect(json.url).toContain('notifications/');
    expect(json.url.endsWith('.png')).toBe(true);
    expect(Object.keys(json)).toEqual(['url', 'image']);
    expect(json.image).toBeDefined();
    expect(json.image.id).toBeDefined();
    expect(putCalls.length).toBe(1);
    expect(putCalls[0].contentType).toBe('image/png');
    // No credentials leaked in response
    expect(JSON.stringify(json)).not.toContain('minioadmin');
  });

  it('POST /api/v1/upload/image - treats empty string expiry as omitted (200)', async () => {
    const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const png = new File([bytes], 'tiny.png', { type: 'image/png' });
    const res = await app.handle(multipartRequestWithExpiry(png, '   ', true));
    expect(res.status).toBe(200);
  });

  it('POST /api/v1/upload/image - rejects non-whitelisted expiry with 422', async () => {
    const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const png = new File([bytes], 'tiny.png', { type: 'image/png' });
    const res = await app.handle(multipartRequestWithExpiry(png, '999', true));
    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/v1/upload/image - rejects non-string expiry (e.g. File) with 422', async () => {
    const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const png = new File([bytes], 'tiny.png', { type: 'image/png' });
    const badExpiryFile = new File([bytes], 'bad.txt', { type: 'text/plain' });
    const res = await app.handle(multipartRequestWithExpiry(png, badExpiryFile, true));
    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.error.code).toBe('VALIDATION_ERROR');
  });
});
