import { describe, expect, it } from 'bun:test';
import { Elysia } from 'elysia';
import { z } from 'zod';
import { errorHandlerPlugin, AppError } from './error-handler';
import { authPlugin } from './auth';

describe('Plugins', () => {
  describe('errorHandlerPlugin', () => {
    const testApp = new Elysia()
      .use(errorHandlerPlugin)
      .get('/test-app-error', () => {
        throw new AppError('CUSTOM_ERROR', 'Custom error message', 400);
      })
      .get('/test-zod-error', () => {
        const schema = z.object({ email: z.string().email() });
        schema.parse({ email: 'not-an-email' });
      });

    it('formats AppError with custom code and status', async () => {
      const res = await testApp.handle(new Request('http://localhost/test-app-error'));
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json).toEqual({
        error: {
          code: 'CUSTOM_ERROR',
          message: 'Custom error message',
        },
      });
    });

    it('formats ZodError as 422 with issues', async () => {
      const res = await testApp.handle(new Request('http://localhost/test-zod-error'));
      expect(res.status).toBe(422);
      const json = await res.json();
      expect(json.error.code).toBe('VALIDATION_ERROR');
      expect(Array.isArray(json.issues)).toBe(true);
      expect(json.issues.length).toBeGreaterThan(0);
    });
  });

  describe('authPlugin route protection', () => {
    const testApp = new Elysia()
      .use(authPlugin)
      .group('/api/v1', (app) =>
        app
          .get('/health', () => ({ ok: true }))
          .get('/auth/login', () => ({ message: 'public login' }))
          .get('/protected-test', ({ user }) => ({ secret: 'data', user }))
      );

    it('allows public health endpoint without token', async () => {
      const res = await testApp.handle(new Request('http://localhost/api/v1/health'));
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });
    });

    it('allows public auth/login endpoint without token', async () => {
      const res = await testApp.handle(new Request('http://localhost/api/v1/auth/login'));
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ message: 'public login' });
    });

    it('rejects protected route with 401 when unauthenticated', async () => {
      const res = await testApp.handle(new Request('http://localhost/api/v1/protected-test'));
      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json).toEqual({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
        },
      });
    });
  });
});
