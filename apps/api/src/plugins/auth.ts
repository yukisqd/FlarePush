import { Elysia } from 'elysia';
import { jwt } from '@elysiajs/jwt';

export interface AuthUser {
  id: string;
  email: string;
  role: string;
}

export const authPlugin = new Elysia({ name: 'plugin.auth' })
  .use(
    jwt({
      name: 'jwt',
      secret: process.env.JWT_SECRET || 'flarepush-super-secret-jwt-key-min-32-chars',
    })
  )
  .derive({ as: 'global' }, async ({ jwt, headers }) => {
    const authHeader = headers['authorization'];
    if (!authHeader?.startsWith('Bearer ')) {
      return { user: null as AuthUser | null };
    }
    const token = authHeader.slice(7);
    try {
      const payload = await jwt.verify(token);
      if (!payload || typeof payload !== 'object') {
        return { user: null as AuthUser | null };
      }
      return { user: payload as unknown as AuthUser };
    } catch {
      return { user: null as AuthUser | null };
    }
  })
  .onBeforeHandle({ as: 'global' }, ({ path, user, set }) => {
    const publicPaths = ['/api/v1/health', '/api/v1/auth/login', '/api/v1/auth/logout'];
    if (path.startsWith('/swagger') || publicPaths.includes(path)) {
      return;
    }
    if (path.startsWith('/api/v1')) {
      if (!user) {
        set.status = 401;
        return {
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required',
          },
        };
      }
    }
  });
