import { Elysia } from 'elysia';
import { LoginRequestSchema } from '@flare/shared';
import { authService } from '../services/auth.service';
import { authPlugin } from '../plugins/auth';
import { AppError } from '../plugins/error-handler';

export const authRoutes = new Elysia({ prefix: '/auth' })
  .use(authPlugin)
  .post('/login', async ({ body, jwt }) => {
    const validated = LoginRequestSchema.parse(body);
    const result = await authService.login(validated, jwt);
    return result;
  })
  .get('/me', async ({ user }) => {
    if (!user) {
      throw new AppError('UNAUTHORIZED', 'Authentication required', 401);
    }
    const profile = await authService.getProfile(user.id);
    return { user: profile };
  })
  .post('/logout', () => {
    return { ok: true };
  });
