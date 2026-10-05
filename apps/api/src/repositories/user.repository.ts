import { eq } from 'drizzle-orm';
import { db, users } from '../db';

export type UserRecord = typeof users.$inferSelect;
export type NewUserRecord = typeof users.$inferInsert;

export class UserRepository {
  async findByEmail(email: string): Promise<UserRecord | null> {
    const results = await db.select().from(users).where(eq(users.email, email)).limit(1);
    return results[0] || null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    const results = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return results[0] || null;
  }

  async create(data: NewUserRecord): Promise<UserRecord> {
    const results = await db.insert(users).values(data).returning();
    return results[0];
  }
}

export const userRepository = new UserRepository();
