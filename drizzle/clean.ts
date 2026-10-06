import { and, eq, inArray, like, ne, or } from 'drizzle-orm';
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

/** Seeded admin from drizzle/seed.ts. Never deleted. */
const ADMIN_EMAIL = 'admin@flarepush.internal';

/**
 * Deletes ONLY rows the e2e suite created.
 *
 * Why this exists
 *
 * Two problems made a blanket wipe wrong:
 *
 *  1. `db:clean` used to delete every app, device, notification and template.
 *     That is fine for a disposable database, but it also destroyed any real dev
 *     data a developer had registered — including genuinely working Firebase
 *     apps.
 *  2. The converse is now the real hazard. Because a dev worker used to share
 *     the e2e queue, a dev API could deactivate an e2e app mid-test. Any cleanup
 *     that trusted `is_active` would then either resurrect rows it should have
 *     left alone, or delete rows it should not. Scoping by the e2e name prefix
 *     is a far more honest definition of "test data" than a status flag.
 *
 * Everything e2e creates is named, so the prefix is a reliable marker:
 *   - apps          names beginning `E2E `, `UA `, `PROBE `
 *   - devices       raw tokens beginning `e2e-raw-token-`
 *   - notifications titles beginning `e2e-`, `E2E `, `UA `, `PROBE `,
 *                   OR any notification targeting an e2e app
 *
 * A notification is matched on either its title or its targets, so one whose
 * title was set through the API is still caught.
 *
 * The admin user is always preserved; non-admin users are removed only when
 * their email carries an e2e marker.
 *
 * Usage: bun drizzle/clean.ts
 */
async function clean() {
  console.log('🧹 Cleaning e2e-owned records (leaving dev data untouched)...');

  const appNamePattern = or(
    like(firebaseApps.name, 'E2E %'),
    like(firebaseApps.name, 'UA %'),
    like(firebaseApps.name, 'PROBE %')
  );

  try {
    const e2eApps = await db
      .select({ id: firebaseApps.id })
      .from(firebaseApps)
      .where(appNamePattern);
    const appIds = e2eApps.map((a) => a.id);

    if (appIds.length === 0) {
      console.log('ℹ️ No e2e apps found — nothing to clean.');
      return;
    }

    // Notifications are ours if the title is marked, or if any target row points
    // at an e2e app. Resolved to concrete ids first so the deletes below stay
    // simple and the counts are reportable.
    const targetRows = await db
      .select({ notificationId: notificationTargets.notificationId })
      .from(notificationTargets)
      .where(inArray(notificationTargets.firebaseAppId, appIds));

    const byTargetIds = [...new Set(targetRows.map((t) => t.notificationId))];
    const byTitleRows = await db
      .select({ id: notifications.id })
      .from(notifications)
      .where(
        or(
          like(notifications.title, 'e2e-%'),
          like(notifications.title, 'E2E %'),
          like(notifications.title, 'UA %'),
          like(notifications.title, 'PROBE %')
        )
      );

    const notificationIds = [
      ...new Set([...byTargetIds, ...byTitleRows.map((n) => n.id)]),
    ];

    // Children before parents. notification_templates is FK'd to users too, so
    // it must go before non-admin users are removed or that delete fails.
    const deletedDeliveries = await db
      .delete(deliveries)
      .where(
        notificationIds.length
          ? or(
              inArray(deliveries.notificationId, notificationIds),
              inArray(deliveries.firebaseAppId, appIds)
            )
          : inArray(deliveries.firebaseAppId, appIds)
      )
      .returning({ id: deliveries.id });

    // notification_targets has a composite primary key and no `id` column, so
    // the returning clause must name the real key columns.
    const deletedTargets = await db
      .delete(notificationTargets)
      .where(
        notificationIds.length
          ? or(
              inArray(notificationTargets.firebaseAppId, appIds),
              inArray(notificationTargets.notificationId, notificationIds)
            )
          : inArray(notificationTargets.firebaseAppId, appIds)
      )
      .returning({ notificationId: notificationTargets.notificationId });

    const deletedNotifications = notificationIds.length
      ? await db
          .delete(notifications)
          .where(inArray(notifications.id, notificationIds))
          .returning({ id: notifications.id })
      : [];

    const deletedDevices = await db
      .delete(devices)
      .where(
        or(
          like(devices.token, 'e2e-raw-token-%'),
          inArray(devices.firebaseAppId, appIds)
        )
      )
      .returning({ id: devices.id });

    const deletedApps = await db
      .delete(firebaseApps)
      .where(appNamePattern)
      .returning({ id: firebaseApps.id });

    const deletedTemplates = await db
      .delete(notificationTemplates)
      .where(
        or(
          like(notificationTemplates.name, 'E2E %'),
          like(notificationTemplates.name, 'e2e-%')
        )
      )
      .returning({ id: notificationTemplates.id });

    const deletedUsers = await db
      .delete(users)
      .where(
        and(
          or(like(users.email, 'e2e-%'), like(users.email, 'e2e@%')),
          // Belt and braces: the seeded admin must survive even if an e2e-ish
          // account was created with that exact address.
          ne(users.email, ADMIN_EMAIL)
        )
      )
      .returning({ id: users.id });

    console.log('✅ Removed e2e-owned rows:');
    console.log(`   apps          ${deletedApps.length}`);
    console.log(`   devices       ${deletedDevices.length}`);
    console.log(`   notifications ${deletedNotifications.length}`);
    console.log(`   targets       ${deletedTargets.length}`);
    console.log(`   deliveries    ${deletedDeliveries.length}`);
    console.log(`   templates     ${deletedTemplates.length}`);
    console.log(`   users         ${deletedUsers.length}`);
    console.log('ℹ️ Non-e2e apps, devices and notifications were left in place.');
    console.log('ℹ️ Admin user account preserved for login.');
  } catch (error) {
    console.error('❌ Clean failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}


clean();