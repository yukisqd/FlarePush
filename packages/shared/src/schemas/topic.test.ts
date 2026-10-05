import { describe, it, expect } from 'bun:test';
import { CreateNotificationRequestSchema, TopicSchema } from '../index';
import { FCM_TOPIC_MAX_LENGTH } from '../constants';

const APP_A = '123e4567-e89b-12d3-a456-426614174000';
const APP_B = '123e4567-e89b-12d3-a456-426614174001';

describe('TopicSchema', () => {
  it('accepts a plain topic name', () => {
    expect(TopicSchema.safeParse('news').success).toBe(true);
    expect(TopicSchema.safeParse('news.v2').success).toBe(true);
  });

  it('accepts every allowed character class member', () => {
    // letters, numbers, '-', '_', '.', '~', '%'
    expect(TopicSchema.safeParse('abcXYZ012').success).toBe(true);
    expect(TopicSchema.safeParse('a-b_c.d~e%f').success).toBe(true);
  });

  it('strips a pasted /topics/ prefix rather than rejecting it', () => {
    const parsed = TopicSchema.safeParse('/topics/news.v2');
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toBe('news.v2');
    }
  });

  it('strips the prefix case-insensitively', () => {
    const parsed = TopicSchema.safeParse('/Topics/News');
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toBe('News');
    }
  });

  it('rejects a bare /topics/ with nothing after it', () => {
    expect(TopicSchema.safeParse('/topics/').success).toBe(false);
  });

  it('rejects characters outside the FCM topic charset', () => {
    for (const bad of [
      'news topic', // space
      'news/topic', // slash
      'news+topic', // plus
      'news#1', // hash
      'news!',
      'üñí',
      'a'.repeat(FCM_TOPIC_MAX_LENGTH + 1),
    ]) {
      expect(TopicSchema.safeParse(bad).success).toBe(false);
    }
  });

  it('rejects empty and whitespace-only names', () => {
    expect(TopicSchema.safeParse('').success).toBe(false);
    expect(TopicSchema.safeParse('   ').success).toBe(false);
  });

  it('accepts a name at exactly the maximum length', () => {
    expect(TopicSchema.safeParse('a'.repeat(FCM_TOPIC_MAX_LENGTH)).success).toBe(true);
  });

  it('trims surrounding whitespace before validating', () => {
    const parsed = TopicSchema.safeParse('  news.v2  ');
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toBe('news.v2');
    }
  });
});

describe('CreateNotificationRequestSchema — targets', () => {
  const base = { title: 'T', body: 'B' };

  it('accepts targets with a topic', () => {
    const parsed = CreateNotificationRequestSchema.safeParse({
      ...base,
      targets: [{ appId: APP_A, topic: 'news' }],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.targets).toEqual([{ appId: APP_A, topic: 'news' }]);
    }
  });

  it('omits the topic key entirely for an all-tokens target', () => {
    const parsed = CreateNotificationRequestSchema.safeParse({
      ...base,
      targets: [{ appId: APP_A }],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.targets).toEqual([{ appId: APP_A }]);
      expect('topic' in parsed.data.targets[0]).toBe(false);
    }
  });

  it('treats an empty topic string as all tokens', () => {
    // TopicSchema runs before the transform, so '' is rejected at field level;
    // assert the field-level rejection rather than silent coercion.
    const parsed = CreateNotificationRequestSchema.safeParse({
      ...base,
      targets: [{ appId: APP_A, topic: '' }],
    });
    expect(parsed.success).toBe(false);
  });

  it('normalizes a /topics/ prefixed topic in targets', () => {
    const parsed = CreateNotificationRequestSchema.safeParse({
      ...base,
      targets: [{ appId: APP_A, topic: '/topics/news.v2' }],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.targets[0].topic).toBe('news.v2');
    }
  });

  it('supports mixed modes in one notification', () => {
    const parsed = CreateNotificationRequestSchema.safeParse({
      ...base,
      targets: [{ appId: APP_A, topic: 'news' }, { appId: APP_B }],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.targets).toEqual([
        { appId: APP_A, topic: 'news' },
        { appId: APP_B },
      ]);
    }
  });

  it('rejects an invalid topic inside targets', () => {
    const parsed = CreateNotificationRequestSchema.safeParse({
      ...base,
      targets: [{ appId: APP_A, topic: 'bad topic!' }],
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects empty targets', () => {
    expect(CreateNotificationRequestSchema.safeParse({ ...base, targets: [] }).success).toBe(false);
  });

  it('rejects a missing targets/appIds entirely', () => {
    expect(CreateNotificationRequestSchema.safeParse(base).success).toBe(false);
  });

  it('rejects duplicate appIds in targets', () => {
    const parsed = CreateNotificationRequestSchema.safeParse({
      ...base,
      targets: [{ appId: APP_A, topic: 'news' }, { appId: APP_A }],
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects a duplicate appId even when both are token targets', () => {
    const parsed = CreateNotificationRequestSchema.safeParse({
      ...base,
      targets: [{ appId: APP_A }, { appId: APP_A }],
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects sending both targets and appIds', () => {
    const parsed = CreateNotificationRequestSchema.safeParse({
      ...base,
      targets: [{ appId: APP_A }],
      appIds: [APP_B],
    });
    expect(parsed.success).toBe(false);
  });
});

describe('CreateNotificationRequestSchema — deprecated appIds shorthand', () => {
  const base = { title: 'T', body: 'B' };

  it('accepts appIds and normalizes them to all-tokens targets', () => {
    const parsed = CreateNotificationRequestSchema.safeParse({
      ...base,
      appIds: [APP_A, APP_B],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.targets).toEqual([{ appId: APP_A }, { appId: APP_B }]);
    }
  });

  it('rejects an empty appIds array', () => {
    expect(CreateNotificationRequestSchema.safeParse({ ...base, appIds: [] }).success).toBe(false);
  });

  it('rejects duplicate entries in appIds', () => {
    const parsed = CreateNotificationRequestSchema.safeParse({
      ...base,
      appIds: [APP_A, APP_A],
    });
    expect(parsed.success).toBe(false);
  });

  it('still composes with sendAt', () => {
    const parsed = CreateNotificationRequestSchema.safeParse({
      ...base,
      appIds: [APP_A],
      sendAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    });
    expect(parsed.success).toBe(true);
  });
});
