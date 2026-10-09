import { describe, expect, it } from 'bun:test';
import {
  FCM_TOPIC_PATTERN,
  PRESET_CUSTOM,
  PRESET_DATA_KEYS,
  PRESET_TOPICS,
  IMAGE_CLEANUP_DEFAULT_HOURS,
  IMAGE_CLEANUP_PRESET_HOURS,
} from './index';
import { TopicSchema } from '../schemas';

/**
 * These constants drive the composer's dropdowns. Two properties are load-bearing:
 *
 *  1. PRESET_CUSTOM must fail TopicSchema. It is the value that reveals the
 *     free-text field; if it ever reached a request as a topic it would create a
 *     topic literally named "*custom*" in every Firebase project. Because '*' is
 *     rejected by FCM_TOPIC_PATTERN, that leak is a loud 422 instead.
 *  2. Every preset must itself be a valid topic. A dropdown entry that the API
 *     refuses is worse than no dropdown at all.
 */
describe('composer presets', () => {
  it('sentinel fails FCM_TOPIC_PATTERN and TopicSchema', () => {
    expect(FCM_TOPIC_PATTERN.test(PRESET_CUSTOM)).toBe(false);
    expect(TopicSchema.safeParse(PRESET_CUSTOM).success).toBe(false);
  });

  it('cannot collide with a legal topic name', () => {
    // If a sentinel were built from legal characters an operator could both
    // type it by hand and have it selected, with two different meanings.
    for (const topic of PRESET_TOPICS) {
      expect(topic).not.toBe(PRESET_CUSTOM);
    }
    const keys: readonly string[] = PRESET_DATA_KEYS;
    expect(keys).not.toContain(PRESET_CUSTOM);
  });

  it('includes the topics the product requires', () => {
    for (const required of ['ios', 'android', 'news']) {
      const topics: readonly string[] = PRESET_TOPICS;
      expect(topics).toContain(required);
    }
  });

  it('includes the data key the product requires', () => {
    const keys: readonly string[] = PRESET_DATA_KEYS;
    expect(keys).toContain('link');
  });

  it('every topic preset is a valid FCM topic', () => {
    for (const topic of PRESET_TOPICS) {
      const result = TopicSchema.safeParse(topic);
      expect(result.success, `preset topic "${topic}" must be valid`).toBe(true);
    }
  });

  it('presets have no duplicates and are lowercase-safe', () => {
    const lists: string[][] = [[...PRESET_TOPICS], [...PRESET_DATA_KEYS]];
    for (const list of lists) {
      expect(new Set(list).size).toBe(list.length);
      for (const value of list) {
        expect(value).toBe(value.toLowerCase());
        expect(value).not.toBe('');
      }
    }
  });

  it('data keys are safe as FCM data payload keys', () => {
    // FCM data values must be strings and the payload is capped at 4KB; keys
    // follow the same charset as topic names in practice.
    for (const key of PRESET_DATA_KEYS) {
      expect(FCM_TOPIC_PATTERN.test(key)).toBe(true);
    }
  });
});

describe('image cleanup presets', () => {
  it('offers the presets the composer renders', () => {
    const hours = [...IMAGE_CLEANUP_PRESET_HOURS];
    expect(hours).toEqual([1, 6, 24, 72, 168]);
  });

  it('defaults to 24h and that value is itself a preset', () => {
    const hours = [...IMAGE_CLEANUP_PRESET_HOURS];
    expect(IMAGE_CLEANUP_DEFAULT_HOURS).toBe(24);
    expect(hours).toContain(IMAGE_CLEANUP_DEFAULT_HOURS);
  });

  it('has no duplicates — a duplicate renders two identical dropdown entries', () => {
    expect(new Set(IMAGE_CLEANUP_PRESET_HOURS).size).toBe(IMAGE_CLEANUP_PRESET_HOURS.length);
  });

  it('is ascending, so the dropdown reads in order', () => {
    const hours = [...IMAGE_CLEANUP_PRESET_HOURS];
    expect([...hours].sort((a, b) => a - b)).toEqual(hours);
  });
});
