import { apiFetch } from '../../shared/api/client';
import type {
  TemplatePublic,
  UpsertTemplateInput,
  UpdateTemplateInput,
} from '@flare/shared';

export async function fetchTemplates(params: {
  limit?: number;
  offset?: number;
} = {}): Promise<{ templates: TemplatePublic[]; total: number }> {
  return apiFetch<{ templates: TemplatePublic[]; total: number }>('/api/v1/templates', {
    query: params,
  });
}

export async function fetchTemplateById(id: string): Promise<TemplatePublic> {
  const data = await apiFetch<{ template: TemplatePublic }>(`/api/v1/templates/${id}`);
  return data.template;
}

export async function createTemplate(input: UpsertTemplateInput): Promise<TemplatePublic> {
  const data = await apiFetch<{ template: TemplatePublic }>('/api/v1/templates', {
    method: 'POST',
    body: input,
  });
  return data.template;
}

export async function updateTemplate(
  id: string,
  input: UpdateTemplateInput
): Promise<TemplatePublic> {
  const data = await apiFetch<{ template: TemplatePublic }>(`/api/v1/templates/${id}`, {
    method: 'PATCH',
    body: input,
  });
  return data.template;
}

export async function deleteTemplate(id: string): Promise<void> {
  await apiFetch(`/api/v1/templates/${id}`, {
    method: 'DELETE',
  });
}
