import { describe, expect, it } from 'bun:test';
import { UpsertTemplateBodySchema, TemplatePublicSchema } from '../index';

describe('UpsertTemplateBodySchema', () => {
  const valid = {
    name: 'Black Friday Sale',
    title: 'Flash Sale Alert',
    body: 'Enjoy 50% discount on all courses today!',
    imageUrl: 'https://images.flarepush.internal/sale.png',
    data: { campaign: 'black_friday' },
  };

  it('accepts a valid template payload', () => {
    const parsed = UpsertTemplateBodySchema.safeParse(valid);
    expect(parsed.success).toBe(true);
  });

  it('rejects an empty name', () => {
    const parsed = UpsertTemplateBodySchema.safeParse({ ...valid, name: '' });
    expect(parsed.success).toBe(false);
  });

  it('rejects an http:// image URL (https only)', () => {
    const parsed = UpsertTemplateBodySchema.safeParse({
      ...valid,
      imageUrl: 'http://example.com/banner.png',
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects oversized data payloads (>4KB)', () => {
    const parsed = UpsertTemplateBodySchema.safeParse({
      ...valid,
      data: { blob: 'x'.repeat(5000) },
    });
    expect(parsed.success).toBe(false);
  });

  it('accepts a missing imageUrl and missing data', () => {
    const parsed = UpsertTemplateBodySchema.safeParse({
      name: 'Plain',
      title: 'Hello',
      body: 'World',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.data).toEqual({});
    }
  });
});

describe('TemplatePublicSchema', () => {
  it('validates the public template shape', () => {
    const parsed = TemplatePublicSchema.safeParse({
      id: '123e4567-e89b-12d3-a456-426614174000',
      name: 'Welcome',
      title: 'Welcome aboard',
      body: 'Thanks for installing',
      imageUrl: null,
      data: { screen: 'home' },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    expect(parsed.success).toBe(true);
  });
});
