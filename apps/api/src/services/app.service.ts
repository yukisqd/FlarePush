import { appRepository, AppRepository, type FirebaseAppEntity } from '../repositories/app.repository';
import { cryptoService, CryptoService } from './crypto.service';
import { firebaseService, FirebaseService } from './firebase.service';
import type { CreateAppRequest, UpdateAppRequest, AppResponse } from '@flare/shared';

export class AppService {
  constructor(
    private repo: AppRepository = appRepository,
    private crypto: CryptoService = cryptoService,
    private firebase: FirebaseService = firebaseService
  ) {}

  private toResponse(entity: FirebaseAppEntity): AppResponse {
    return {
      id: entity.id,
      name: entity.name,
      firebaseProjectId: entity.firebaseProjectId,
      isActive: entity.isActive,
      createdAt: entity.createdAt.toISOString(),
      updatedAt: entity.updatedAt.toISOString(),
    };
  }

  async listApps(): Promise<AppResponse[]> {
    const apps = await this.repo.findAll();
    return apps.map((a) => this.toResponse(a));
  }

  async getAppById(id: string): Promise<AppResponse | null> {
    const app = await this.repo.findById(id);
    if (!app) return null;
    return this.toResponse(app);
  }

  async createApp(input: CreateAppRequest): Promise<AppResponse> {
    // Validate service account JSON structure
    const sa = this.firebase.validateServiceAccountJson(input.serviceAccountJson);
    const projectId = sa.project_id;

    // Check uniqueness of firebaseProjectId
    const existing = await this.repo.findByProjectId(projectId);
    if (existing) {
      throw new Error(`Firebase app with project ID "${projectId}" is already registered`);
    }

    // Encrypt credentials at rest
    const credentialsEncrypted = this.crypto.encrypt(input.serviceAccountJson);

    const created = await this.repo.create({
      name: input.name,
      firebaseProjectId: projectId,
      credentialsEncrypted,
      isActive: true,
    });

    return this.toResponse(created);
  }

  async updateApp(id: string, input: UpdateAppRequest): Promise<AppResponse | null> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return null;
    }

    const updated = await this.repo.update(id, {
      name: input.name,
      isActive: input.isActive,
    });

    if (!updated) return null;

    // If marked inactive, also remove from active client cache
    if (input.isActive === false) {
      await this.firebase.removeAppClient(id);
    }

    return this.toResponse(updated);
  }

  async deleteApp(id: string): Promise<boolean> {
    await this.firebase.removeAppClient(id);
    return this.repo.delete(id);
  }
}

export const appService = new AppService();
