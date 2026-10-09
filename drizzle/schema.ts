import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  jsonb,
  timestamp,
  uniqueIndex,
  primaryKey,
  check,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { FCM_TOPIC_MAX_LENGTH } from '../packages/shared/src/constants';
import { relations } from 'drizzle-orm';

// Users table
export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: varchar('role', { length: 50 }).default('admin').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  notifications: many(notifications),
  notificationTemplates: many(notificationTemplates),
}));

// Firebase apps table
export const firebaseApps = pgTable('firebase_apps', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  firebaseProjectId: varchar('firebase_project_id', { length: 255 }).notNull().unique(),
  credentialsEncrypted: text('credentials_encrypted').notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const firebaseAppsRelations = relations(firebaseApps, ({ many }) => ({
  devices: many(devices),
  notificationTargets: many(notificationTargets),
  deliveries: many(deliveries),
}));

// Devices table
export const devices = pgTable(
  'devices',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    firebaseAppId: uuid('firebase_app_id')
      .references(() => firebaseApps.id, { onDelete: 'cascade' })
      .notNull(),
    token: text('token').notNull(),
    platform: varchar('platform', { length: 50 }).notNull(),
    lastSeen: timestamp('last_seen', { withTimezone: true }).defaultNow().notNull(),
    metadata: jsonb('metadata').default({}).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('devices_app_token_idx').on(t.firebaseAppId, t.token),
  ]
);

export const devicesRelations = relations(devices, ({ one }) => ({
  app: one(firebaseApps, {
    fields: [devices.firebaseAppId],
    references: [firebaseApps.id],
  }),
}));

// Notifications table
export const notifications = pgTable('notifications', {
  id: uuid('id').defaultRandom().primaryKey(),
  title: varchar('title', { length: 255 }).notNull(),
  body: text('body').notNull(),
  imageUrl: text('image_url'),
  data: jsonb('data').default({}).notNull(),
  status: varchar('status', { length: 50 }).default('queued').notNull(),
  sendAt: timestamp('send_at', { withTimezone: true }),
  cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
  createdBy: uuid('created_by')
    .references(() => users.id)
    .notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const notificationsRelations = relations(notifications, ({ one, many }) => ({
  author: one(users, {
    fields: [notifications.createdBy],
    references: [users.id],
  }),
  targets: many(notificationTargets),
  deliveries: many(deliveries),
}));

// Notification templates (reusable title/body/image/data library, P3-A)
export const notificationTemplates = pgTable('notification_templates', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  title: varchar('title', { length: 255 }).notNull(),
  body: text('body').notNull(),
  imageUrl: text('image_url'),
  data: jsonb('data').default({}).notNull(),
  createdBy: uuid('created_by')
    .references(() => users.id)
    .notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const notificationTemplatesRelations = relations(notificationTemplates, ({ one }) => ({
  author: one(users, {
    fields: [notificationTemplates.createdBy],
    references: [users.id],
  }),
}));

// Images table
export const images = pgTable(
  'images',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    key: text('key').notNull(),
    url: text('url').notNull(),
    contentType: varchar('content_type', { length: 50 }).notNull(),
    // Nullable: adoption learns the key from a bucket listing, which is all the
    // S3 ListObjects response guarantees.
    sizeBytes: integer('size_bytes'),
    // NULL means "kept until an operator deletes it". Never a default policy.
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    pinned: boolean('pinned').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('images_key_unique').on(t.key)]
);

// Notification targets join table
export const notificationTargets = pgTable(
  'notification_targets',
  {
    notificationId: uuid('notification_id')
      .references(() => notifications.id, { onDelete: 'cascade' })
      .notNull(),
    firebaseAppId: uuid('firebase_app_id')
      .references(() => firebaseApps.id, { onDelete: 'cascade' })
      .notNull(),
    // P3-C: a target is EITHER all stored tokens of this app (NULL) OR one
    // FCM topic on this app (non-NULL). Never both. The value is a snapshot:
    // editing a template later must not change how a notification was sent.
    topic: text('topic'),
  },
  (t) => [
    primaryKey({ columns: [t.notificationId, t.firebaseAppId] }),
    // Belt-and-braces with TopicSchema in packages/shared: a topic column is
    // either NULL (all tokens) or a bare FCM topic name with no /topics/
    // prefix. Keeps a hand-written or migrated row from reaching the queue.
    // sql.raw: DDL cannot take bind parameters, so the bound must be inlined.
    // The class puts '-' last on purpose: in a Postgres POSIX bracket
    // expression `0-9-_` parses as an invalid character range, whereas the
    // equivalent JS regex treats '-' as a literal.
    check(
      'notification_targets_topic_charset',
      sql`${t.topic} is null or (char_length(${t.topic}) between 1 and ${sql.raw(String(FCM_TOPIC_MAX_LENGTH))} and ${t.topic} ~ '^[A-Za-z0-9_.~%-]+$')`
    ),
  ]
);

export const notificationTargetsRelations = relations(notificationTargets, ({ one }) => ({
  notification: one(notifications, {
    fields: [notificationTargets.notificationId],
    references: [notifications.id],
  }),
  app: one(firebaseApps, {
    fields: [notificationTargets.firebaseAppId],
    references: [firebaseApps.id],
  }),
}));

// Deliveries table
export const deliveries = pgTable('deliveries', {
  id: uuid('id').defaultRandom().primaryKey(),
  notificationId: uuid('notification_id')
    .references(() => notifications.id, { onDelete: 'cascade' })
    .notNull(),
  firebaseAppId: uuid('firebase_app_id')
    .references(() => firebaseApps.id, { onDelete: 'cascade' })
    .notNull(),
  successCount: integer('success_count').default(0).notNull(),
  failureCount: integer('failure_count').default(0).notNull(),
  error: jsonb('error'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const deliveriesRelations = relations(deliveries, ({ one }) => ({
  notification: one(notifications, {
    fields: [deliveries.notificationId],
    references: [notifications.id],
  }),
  app: one(firebaseApps, {
    fields: [deliveries.firebaseAppId],
    references: [firebaseApps.id],
  }),
}));
