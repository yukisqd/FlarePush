import { Elysia } from 'elysia';
import { cors } from '@elysiajs/cors';
import { swagger } from '@elysiajs/swagger';
import { errorHandlerPlugin } from './plugins/error-handler';
import { authPlugin } from './plugins/auth';
import { authRoutes } from './routes/auth';
import { appRoutes } from './routes/apps';
import { deviceRoutes } from './routes/devices';

const port = Number(process.env.PORT) || 3001;

export const app = new Elysia()
  .use(cors())
  .use(errorHandlerPlugin)
  .use(
    swagger({
      path: '/swagger',
      documentation: {
        info: {
          title: 'FlarePush API',
          version: '1.0.0',
        },
      },
    })
  )
  .use(authPlugin)
  .group('/api/v1', (app) =>
    app
      .get('/health', () => ({ ok: true }))
      .use(authRoutes)
      .use(appRoutes)
      .use(deviceRoutes)
  )
  .listen(port);

console.log(`🚀 API server is running at http://localhost:${port}`);
