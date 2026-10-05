import {
  templateRepository,
  TemplateRepository,
  type NotificationTemplateEntity,
  type CreateTemplateData,
  type UpdateTemplateData,
} from '../repositories/template.repository';
import type { TemplatePublic, UpsertTemplateBody, UpdateTemplateBody } from '@flare/shared';

export class TemplateService {
  constructor(private repo: TemplateRepository = templateRepository) {}

  private toPublic(entity: NotificationTemplateEntity): TemplatePublic {
    return {
      id: entity.id,
      name: entity.name,
      title: entity.title,
      body: entity.body,
      imageUrl: entity.imageUrl,
      data: (entity.data as Record<string, string>) || {},
      createdAt: entity.createdAt.toISOString(),
      updatedAt: entity.updatedAt.toISOString(),
    };
  }

  async createTemplate(input: UpsertTemplateBody, userId: string): Promise<TemplatePublic> {
    const payload: CreateTemplateData = {
      name: input.name,
      title: input.title,
      body: input.body,
      imageUrl: input.imageUrl || null,
      data: input.data || {},
      createdBy: userId,
    };
    const created = await this.repo.create(payload);
    return this.toPublic(created);
  }

  async getTemplateById(id: string): Promise<TemplatePublic | null> {
    const entity = await this.repo.findById(id);
    if (!entity) return null;
    return this.toPublic(entity);
  }

  async listTemplates(options: {
    limit?: number;
    offset?: number;
  }): Promise<{ templates: TemplatePublic[]; total: number }> {
    const { templates, total } = await this.repo.findAll(options);
    return {
      templates: templates.map((t) => this.toPublic(t)),
      total,
    };
  }

  async updateTemplate(id: string, input: UpdateTemplateBody): Promise<TemplatePublic | null> {
    const patch: UpdateTemplateData = {};
    if (input.name !== undefined) patch.name = input.name;
    if (input.title !== undefined) patch.title = input.title;
    if (input.body !== undefined) patch.body = input.body;
    if (input.imageUrl !== undefined) patch.imageUrl = input.imageUrl || null;
    if (input.data !== undefined) patch.data = input.data;

    const updated = await this.repo.update(id, patch);
    if (!updated) return null;
    return this.toPublic(updated);
  }

  async deleteTemplate(id: string): Promise<boolean> {
    return this.repo.delete(id);
  }
}

export const templateService = new TemplateService();
