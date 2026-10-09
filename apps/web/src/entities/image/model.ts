import type { ImagePublic } from '@flare/shared';

export type UiImage = ImagePublic;

export function mapImagePublicToUiImage(image: ImagePublic): UiImage {
  return image;
}

/** Absolute ISO deadline for "delete in N hours". Arithmetic only — the API enforces membership. */
export function expiresInHoursToIso(hours: number, from: Date = new Date()): string {
  return new Date(from.getTime() + hours * 3_600_000).toISOString();
}

/**
 * True when the deadline is inside `withinHours` — including one that has
 * already passed. A library image that is about to vanish still carries its
 * deadline (expiry belongs to the image), so the picker must surface it.
 */
export function isExpiringSoon(
  expiresAt: string | null,
  withinHours = 24,
  now: Date = new Date(),
): boolean {
  if (!expiresAt) return false;
  const at = new Date(expiresAt).getTime();
  if (Number.isNaN(at)) return false;
  return at - now.getTime() <= withinHours * 3_600_000;
}

/**
 * Hours left on an image's own deadline, rounded up and floored at 1 so the
 * value is always a selectable option. `null` means "never expires".
 *
 * Reusing a library image must not re-arm its deadline, so the composer's
 * expiry control is seeded from this rather than from the preset default.
 */
export function remainingExpiryHours(
  expiresAt: string | null,
  now: Date = new Date(),
): number | null {
  if (!expiresAt) return null;
  const at = new Date(expiresAt).getTime();
  if (Number.isNaN(at)) return null;
  return Math.max(1, Math.ceil((at - now.getTime()) / 3_600_000));
}

/** Human size for the manager card. `null` — an adopted row — has no known size. */
export function formatImageSize(bytes: number | null): string {
  if (bytes === null) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1_048_576) return `${Math.round(bytes / 1024)} KB`;
  return `${Math.round(bytes / 1_048_576)} MB`;
}

/** Args for the expiry line: 'never' selects images.expiresNever, otherwise { hours } → images.expiresInHours. */
export function imageExpiresLabelArgs(
  image: ImagePublic,
  now: Date = new Date(),
): 'never' | { hours: number } {
  if (!image.expiresAt) return 'never';
  const at = new Date(image.expiresAt).getTime();
  if (Number.isNaN(at)) return 'never';
  const hours = Math.max(0, Math.round((at - now.getTime()) / 3_600_000));
  return { hours };
}
