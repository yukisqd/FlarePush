import { describe, expect, it } from 'bun:test';
import {
  expiresInHoursToIso,
  formatImageSize,
  imageExpiresLabelArgs,
  isExpiringSoon,
  remainingExpiryHours,
} from './model';

const at = (iso: string) => new Date(iso);

describe('expiresInHoursToIso', () => {
  it('adds exactly the requested hours', () => {
    const base = at('2026-04-01T00:00:00.000Z');
    expect(expiresInHoursToIso(6, base)).toBe('2026-04-01T06:00:00.000Z');
    expect(expiresInHoursToIso(168, base)).toBe('2026-04-08T00:00:00.000Z');
  });

  it('accepts 0, which the API rejects — the helper stays arithmetic-only', () => {
    expect(expiresInHoursToIso(0, at('2026-04-01T00:00:00.000Z'))).toBe('2026-04-01T00:00:00.000Z');
  });
});

describe('isExpiringSoon', () => {
  const now = at('2026-04-01T00:00:00.000Z');

  it('is false when no deadline is armed', () => {
    expect(isExpiringSoon(null, 24, now)).toBe(false);
  });

  it('is true within the window and false outside it', () => {
    expect(isExpiringSoon('2026-04-01T23:00:00.000Z', 24, now)).toBe(true);
    expect(isExpiringSoon('2026-04-02T01:00:00.000Z', 24, now)).toBe(false);
  });

  it('is true for a deadline that has already passed, so an overdue image reads as urgent', () => {
    expect(isExpiringSoon('2026-03-31T00:00:00.000Z', 24, now)).toBe(true);
  });

  it('ignores an unparseable value instead of rendering NaN', () => {
    expect(isExpiringSoon('not-a-date', 24, now)).toBe(false);
  });
});

describe('formatImageSize', () => {
  it('is a dash when the size is unknown, as it is for every adopted row', () => {
    expect(formatImageSize(null)).toBe('—');
  });

  it('renders bytes, KB and MB without decimals', () => {
    expect(formatImageSize(512)).toBe('512 B');
    expect(formatImageSize(2048)).toBe('2 KB');
    expect(formatImageSize(1_048_576)).toBe('1 MB');
  });
});

describe('imageExpiresLabelArgs', () => {
  const image = (expiresAt: string | null) => ({ expiresAt } as never);
  const now = at('2026-04-01T00:00:00.000Z');

  it("is 'never' when no deadline is armed", () => {
    expect(imageExpiresLabelArgs(image(null), now)).toBe('never');
  });

  it("is 'never' for an unparseable deadline, not { hours: NaN }", () => {
    expect(imageExpiresLabelArgs(image('tomorrow'), now)).toBe('never');
  });

  it('rounds a future deadline up to whole hours', () => {
    expect(imageExpiresLabelArgs(image('2026-04-01T05:30:00.000Z'), now)).toEqual({ hours: 6 });
  });

  it('floors an elapsed deadline at 0 so the card never shows negative hours', () => {
    expect(imageExpiresLabelArgs(image('2026-03-31T00:00:00.000Z'), now)).toEqual({ hours: 0 });
  });
});

describe('remainingExpiryHours', () => {
  const now = at('2026-04-01T00:00:00.000Z');

  it('is null when no deadline is armed, so the composer seeds "never"', () => {
    expect(remainingExpiryHours(null, now)).toBeNull();
  });

  it('is null for an unparseable deadline rather than NaN', () => {
    expect(remainingExpiryHours('tomorrow', now)).toBeNull();
  });

  it('rounds a partial hour up so the value is a whole selectable option', () => {
    expect(remainingExpiryHours('2026-04-01T05:30:00.000Z', now)).toBe(6);
  });

  it('floors an elapsed deadline at 1 so there is always a valid option', () => {
    expect(remainingExpiryHours('2026-03-31T00:00:00.000Z', now)).toBe(1);
  });

  it('round-trips with expiresInHoursToIso', () => {
    expect(remainingExpiryHours(expiresInHoursToIso(24, now), now)).toBe(24);
  });
});
