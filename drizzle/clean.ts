import { inArray, like, ne, or } from 'drizzle-orm';
import {
  db,
  pool,
  firebaseApps,
  notifications,
  devices,
  deliveries,
  notificationTargets,
  notificationTemplates,
  images,
  users,
} from '../apps/api/src/db';

/**
 * Wipes mock/test data so the panel can be used with real Firebase apps.
 *
 * Default (no flag): deletes every app, device, notification, target, delivery
 * and template, and every user except the seeded admin. That is the clean slate
 * you want before registering your own apps.
 *
 * `--e2e-only`: narrows the delete to rows the e2e suite owns — apps named
 * `E2E `/`UA `/`PROBE `, devices with an `e2e-raw-token-` token, and
 * notifications targeting one of those apps. Use it when you have real dev data
 * you want to keep.
 *
 * Usage:
 *   bun drizzle/clean.ts              # full wipe, admin preserved
 *   bun drizzle/clean.ts --e2e-only   # only e2e-owned rows
 */

const ADMIN_EMAIL = 'admin@flarepush.internal';
const e2eOnly = process.argv.includes('--e2e-only');

async function clean() {
  console.log(
    e2eOnly
      ? '🧹 Cleaning e2e-owned records only (real dev data kept)...'
      : '🧹 Cleaning ALL mock data (every app will be removed)...'
  );

  try {
    if (e2eOnly) {
      await cleanE2eOnly();
    } else {
      await cleanEverything();
    }
  } catch (error) {
    console.error('❌ Clean failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

/**
 * Full wipe. Order matters: children before parents, and notification_templates
 * is FK'd to users, so templates must go before the non-admin users are removed
 * or that delete fails on the FK.
 */
async function cleanEverything() {
  const removedApps = await db.delete(firebaseApps).returning({ id: firebaseApps.id });
  const removedDevices = await db.delete(devices).returning({ id: devices.id });
  const removedDeliveries = await db.delete(deliveries).returning({ id: deliveries.id });
  const removedTargets = await db
    .delete(notificationTargets)
    .returning({ notificationId: notificationTargets.notificationId });
  const removedNotifications = await db.delete(notifications).returning({ id: notifications.id });
  const removedTemplates = await db
    .delete(notificationTemplates)
    .returning({ id: notificationTemplates.id });
  // Rows only. Bucket objects are never deleted by clean: a later
  // POST /api/v1/images/sync re-adopts them with no expiry and unpinned.
  const removedImages = await db.delete(images).returning({ id: images.id });
  const removedUsers = await db
    .delete(users)
    .where(ne(users.email, ADMIN_EMAIL))
    .returning({ id: users.id });

  console.log('✅ Removed:');
  console.log(`   apps          ${removedApps.length}`);
  console.log(`   devices       ${removedDevices.length}`);
  console.log(`   notifications ${removedNotifications.length}`);
  console.log(`   targets       ${removedTargets.length}`);
  console.log(`   deliveries    ${removedDeliveries.length}`);
  console.log(`   templates     ${removedTemplates.length}`);
  console.log(`   images        ${removedImages.length}`);
  console.log(`   users         ${removedUsers.length}`);
  console.log(`ℹ️ Seeded admin (${ADMIN_EMAIL}) preserved — you can still log in.`);
}

/** Deletes only rows belonging to e2e-created apps. */
async function cleanE2eOnly() {
  const nameMatch = or(
    like(firebaseApps.name, 'E2E %'),
    like(firebaseApps.name, 'UA %'),
    like(firebaseApps.name, 'PROBE %'),
    like(firebaseApps.name, 'e2e-%')
  );

  const e2eApps = await db.select({ id: firebaseApps.id }).from(firebaseApps).where(nameMatch);
  const appIds = e2eApps.map((a) => a.id);

  if (appIds.length === 0) {
    console.log('ℹ️ No e2e apps found — nothing to clean.');
    return;
  }

  const targetRows = await db
    .select({ notificationId: notificationTargets.notificationId })
    .from(notificationTargets)
    .where(inArray(notificationTargets.firebaseAppId, appIds));
  const notificationIds = [...new Set(targetRows.map((t) => t.notificationId))];

  await db.delete(deliveries).where(inArray(deliveries.firebaseAppId, appIds));
  await db.delete(notificationTargets).where(inArray(notificationTargets.firebaseAppId, appIds));

  const removeNotifications = notificationIds.length
    ? db.delete(notifications).where(inArray(notifications.id, notificationIds))
    : Promise.resolve([]);

  await removeNotifications;
  await db.delete(devices).where(inArray(devices.firebaseAppId, appIds));
  await db.delete(firebaseApps).where(inArray(firebaseApps.id, appIds));

  console.log(`✅ Removed ${appIds.length} e2e app(s) and their rows.`);
  console.log('ℹ️ Real dev apps were kept.');
}

clean();
