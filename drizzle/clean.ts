import { ne } from 'drizzle-orm';
import {
  db,
  pool,
  firebaseApps,
  notifications,
  devices,
  deliveries,
  notificationTargets,
  notificationTemplates,
  users,
} from '../apps/api/src/db';

async function clean() {
  console.log('🧹 Cleaning test records from database...');
  try {
    // Order matters: children first. notification_templates is FK'd to users
    // too, so it must go before the non-admin users are removed — otherwise the
    // users delete fails on the FK and nothing is cleaned.
    await db.delete(deliveries);
    await db.delete(notificationTargets);
    await db.delete(notificationTemplates);
    await db.delete(notifications);
    await db.delete(devices);
    await db.delete(firebaseApps);
    await db.delete(users).where(ne(users.email, 'admin@flarepush.internal'));
    console.log(
      '✅ Successfully removed all test apps, devices, notifications, templates, and deliveries.'
    );
    console.log('ℹ️ Admin user account preserved for login.');
  } catch (error) {
    console.error('❌ Clean failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

clean();
