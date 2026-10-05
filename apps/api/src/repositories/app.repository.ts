import { eq } from 'drizzle-orm';
import { db } from '../db';
import { firebaseApps } from '../../../../drizzle/schema';
import type { InferSelectModel, InferInsertModel } from 'drizzle-orm';

export type FirebaseAppEntity = InferSelectModel<typeof firebaseApps>;
export type NewFirebaseApp = InferInsertModel<typeof firebaseApps>;

export class AppRepository {
  async findAll(): Promise<FirebaseAppEntity[]> {
    return db
      .select({
        id: firebaseApps.id,
        name: firebaseApps.name,
        firebaseProjectId: firebaseApps.firebaseProjectId,
        credentialsEncrypted: firebaseApps.credentialsEncrypted,
        isActive: firebaseApps.isActive,
        createdAt: firebaseApps.createdAt,
        updatedAt: firebaseApps.updatedAt,
      })
      .from(firebaseApps)
      .orderBy(firebaseApps.createdAt);
  }

  async findById(id: string): Promise<FirebaseAppEntity | null> {
    const result = await db
      .select({
        id: firebaseApps.id,
        name: firebaseApps.name,
        firebaseProjectId: firebaseApps.firebaseProjectId,
        credentialsEncrypted: firebaseApps.credentialsEncrypted,
        isActive: firebaseApps.isActive,
        createdAt: firebaseApps.createdAt,
        updatedAt: firebaseApps.updatedAt,
      })
      .from(firebaseApps)
      .where(eq(firebaseApps.id, id))
      .limit(1);

    return result[0] || null;
  }

  async findByProjectId(projectId: string): Promise<FirebaseAppEntity | null> {
    const result = await db
      .select({
        id: firebaseApps.id,
        name: firebaseApps.name,
        firebaseProjectId: firebaseApps.firebaseProjectId,
        credentialsEncrypted: firebaseApps.credentialsEncrypted,
        isActive: firebaseApps.isActive,
        createdAt: firebaseApps.createdAt,
        updatedAt: firebaseApps.updatedAt,
      })
      .from(firebaseApps)
      .where(eq(firebaseApps.firebaseProjectId, projectId))
      .limit(1);

    return result[0] || null;
  }

  async create(data: {
    name: string;
    firebaseProjectId: string;
    credentialsEncrypted: string;
    isActive?: boolean;
  }): Promise<FirebaseAppEntity> {
    const result = await db
      .insert(firebaseApps)
      .values({
        name: data.name,
        firebaseProjectId: data.firebaseProjectId,
        credentialsEncrypted: data.credentialsEncrypted,
        isActive: data.isActive !== undefined ? data.isActive : true,
      })
      .returning({
        id: firebaseApps.id,
        name: firebaseApps.name,
        firebaseProjectId: firebaseApps.firebaseProjectId,
        credentialsEncrypted: firebaseApps.credentialsEncrypted,
        isActive: firebaseApps.isActive,
        createdAt: firebaseApps.createdAt,
        updatedAt: firebaseApps.updatedAt,
      });

    return result[0];
  }

  async update(
    id: string,
    data: {
      name?: string;
      isActive?: boolean;
      credentialsEncrypted?: string;
    }
  ): Promise<FirebaseAppEntity | null> {
    const updateData: Partial<NewFirebaseApp> & { updatedAt: Date } = {
      updatedAt: new Date(),
    };

    if (data.name !== undefined) updateData.name = data.name;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;
    if (data.credentialsEncrypted !== undefined)
      updateData.credentialsEncrypted = data.credentialsEncrypted;

    const result = await db
      .update(firebaseApps)
      .set(updateData)
      .where(eq(firebaseApps.id, id))
      .returning({
        id: firebaseApps.id,
        name: firebaseApps.name,
        firebaseProjectId: firebaseApps.firebaseProjectId,
        credentialsEncrypted: firebaseApps.credentialsEncrypted,
        isActive: firebaseApps.isActive,
        createdAt: firebaseApps.createdAt,
        updatedAt: firebaseApps.updatedAt,
      });

    return result[0] || null;
  }

  async delete(id: string): Promise<boolean> {
    const result = await db
      .delete(firebaseApps)
      .where(eq(firebaseApps.id, id))
      .returning({ id: firebaseApps.id });

    return result.length > 0;
  }
}

export const appRepository = new AppRepository();
