import { describe, expect, it } from 'bun:test';
import { app } from '../index';

describe('GET /api/v1/health', () => {
  it('returns ok: true with 200', async () => {
    const res = await app.handle(new Request('http://localhost/api/v1/health'));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toEqual({ ok: true });
  });
});
