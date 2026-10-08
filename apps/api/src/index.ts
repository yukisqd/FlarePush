import { Elysia } from 'elysia';
import { cors } from '@elysiajs/cors';
import { swagger } from '@elysiajs/swagger';
import { errorHandlerPlugin } from './plugins/error-handler';
import { authPlugin } from './plugins/auth';
import { authRoutes } from './routes/auth';
import { appRoutes } from './routes/apps';
import { deviceRoutes } from './routes/devices';
import { notificationRoutes } from './routes/notifications';
import { templateRoutes } from './routes/templates';
import { uploadRoutes } from './routes/upload';
import { imageRoutes } from './routes/images';
import { healthService } from './services/health.service';
import { startPushWorker } from './workers/push-worker';

const port = Number(process.env.PORT) || 3001;

/**
 * Whether this process must not run a push worker.
 *
 * `bun test` is detected by an exact argv match on "test", not by substring.
 * The previous substring check (`arg.includes('test')`) also matched any path
 * containing those letters — a production container whose working directory
 * happened to contain "test" would have silently started without a worker, and
 * notifications would have queued forever with nothing draining them.
 */
const isTest =
  process.env.NODE_ENV === 'test' || process.argv.some((arg) => arg === 'test');

// Start BullMQ push worker when running server daemon
if (!isTest) {
  startPushWorker();
}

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
      // Public (JWT allowlist in plugins/auth.ts). Returns dependency booleans
      // only — never hosts, buckets, connection strings or env values.
      .get('/health', async () => healthService.check())
      .use(authRoutes)
      .use(appRoutes)
      .use(deviceRoutes)
      .use(notificationRoutes)
      .use(templateRoutes)
      .use(uploadRoutes)
      .use(imageRoutes)
  )
  .listen(port);

console.log(`🚀 API server is running at http://localhost:${port}`);
