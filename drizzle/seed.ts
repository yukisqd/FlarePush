import { eq } from 'drizzle-orm';
import { db, pool, users } from '../apps/api/src/db';

async function seed() {
  console.log('🌱 Running database seed runner...');
  try {
    const adminEmail = 'admin@flarepush.internal';
    const defaultPassword = process.env.ADMIN_INITIAL_PASSWORD || 'AdminPass123!';

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, adminEmail))
      .limit(1);

    if (existing.length === 0) {
      const hash = await Bun.password.hash(defaultPassword, {
        algorithm: 'bcrypt',
        cost: 10,
      });

      await db.insert(users).values({
        email: adminEmail,
        passwordHash: hash,
        role: 'admin',
      });
      console.log(`✅ Seeded admin user: ${adminEmail}`);
    } else {
      console.log(`ℹ️ Admin user already exists: ${adminEmail}`);
    }
  } catch (error) {
    console.error('❌ Seeding failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

seed();
