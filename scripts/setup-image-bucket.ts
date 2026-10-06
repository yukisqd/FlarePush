/**
 * Prepares the bucket that holds notification images: creates it if missing and
 * makes its objects anonymously readable (GetObject only).
 *
 * WHY
 *
 * FCM and the iOS Notification Service Extension fetch the image URL directly.
 * Nothing in the send path attaches S3 credentials, so the object must be
 * anonymously readable or the image silently fails to appear on the device.
 *
 * Two properties matter, and both fail silently — the panel preview keeps
 * working because the browser and MinIO share a machine:
 *
 *  1. The bucket must exist and allow anonymous GetObject. Otherwise the device
 *     gets 403 and shows title/body with no image.
 *  2. The URL must be reachable from the internet. In dev the upload URL is
 *     built from S3_ENDPOINT, which is `http://localhost:9000` — fine for the
 *     panel's own preview, useless to a phone, which resolves `localhost` to
 *     itself. Set S3_PUBLIC_BASE_URL to a public HTTPS host (a tunnel, or real
 *     S3/R2). This script cannot fix that; it is configuration.
 *
 * Only `s3:GetObject` is granted. `s3:ListBucket` is deliberately NOT granted, so
 * the bucket cannot be enumerated — a mistake this replaces
 * (`mc anonymous set download`) would have allowed.
 *
 * Uses SigV4 directly rather than the `minio/mc` image: that image is not
 * pullable from every registry mirror, and this way there is no extra container,
 * no new dependency, and it works against any S3-compatible endpoint.
 *
 * Usage:
 *   bun scripts/setup-image-bucket.ts           # create bucket + apply policy
 *   bun scripts/setup-image-bucket.ts --check   # report only, change nothing
 */

import { createHash, createHmac } from 'node:crypto';

const S3_ENDPOINT = process.env.S3_ENDPOINT || 'http://localhost:9000';
const S3_BUCKET = process.env.S3_BUCKET || 'flarepush';
const S3_ACCESS_KEY = process.env.S3_ACCESS_KEY;
const S3_SECRET_KEY = process.env.S3_SECRET_KEY;
const REGION = process.env.S3_REGION || 'us-east-1';

const checkOnly = process.argv.includes('--check');

function fail(message: string): never {
  console.error(`❌ ${message}`);
  process.exit(1);
}

if (!S3_ACCESS_KEY || !S3_SECRET_KEY) {
  fail(
    'S3_ACCESS_KEY and S3_SECRET_KEY are required. Copy .env.example to .env if you have not.'
  );
}

const encoder = new TextEncoder();

const PUBLIC_BASE_URL = process.env.S3_PUBLIC_BASE_URL;
const USER_AGENT = 'flarepush-setup-image-bucket';

const sha256Hex = (input: string): string =>
  createHash('sha256').update(input, 'utf8').digest('hex');

const hmac = (key: Buffer | string, data: string): Buffer =>
  createHmac('sha256', key).update(data, 'utf8').digest();

/**
 * AWS SigV4 for a single request. Returns the headers to send.
 *
 * The canonical query string MUST be derived from the actual URL. Hardcoding it
 * (e.g. always "policy=") silently breaks every request that has no query, such
 * as CreateBucket, with SignatureDoesNotMatch.
 */
function signRequest(opts: {
  method: string;
  url: URL;
  payload: string;
}): Record<string, string> {
  const { method, url, payload } = opts;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);

  const payloadHash = sha256Hex(payload);
  const host = url.host;

  // Sorted, percent-encoded key=value pairs. Empty string when there is no query.
  const canonicalQuery = [...url.searchParams.entries()]
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .sort()
    .join('&');

  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';

  const canonicalRequest = [
    method,
    url.pathname,
    canonicalQuery,
    `host:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const scope = `${dateStamp}/${REGION}/s3/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    scope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = hmac(
    hmac(hmac(hmac(`AWS4${S3_SECRET_KEY}`, dateStamp), REGION), 's3'),
    'aws4_request'
  );
  const signature = hmac(signingKey, stringToSign).toString('hex');

  return {
    Authorization:
      `AWS4-HMAC-SHA256 Credential=${S3_ACCESS_KEY}/${scope}, ` +
      `SignedHeaders=${signedHeaders}, Signature=${signature}`,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
    host,
  };
}

const policy = JSON.stringify({
  Version: '2012-10-17',
  Statement: [
    {
      Sid: 'PublicReadObjects',
      Effect: 'Allow',
      Principal: { AWS: ['*'] },
      // GetObject only: objects are fetchable, the bucket is not listable.
      Action: ['s3:GetObject'],
      Resource: [`arn:aws:s3:::${S3_BUCKET}/*`],
    },
  ],
});

async function getPolicy(): Promise<string | null> {
  const url = new URL(`/${S3_BUCKET}`, S3_ENDPOINT);
  url.searchParams.set('policy', '');
  const headers = signRequest({ method: 'GET', url, payload: '' });
  const res = await fetch(url, { method: 'GET', headers });
  if (!res.ok) return null;
  return await res.text();
}

async function putPolicy(): Promise<void> {
  const url = new URL(`/${S3_BUCKET}`, S3_ENDPOINT);
  url.searchParams.set('policy', '');
  const headers = signRequest({ method: 'PUT', url, payload: policy });
  const res = await fetch(url, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: policy,
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    fail(`PutBucketPolicy failed: HTTP ${res.status} ${body.slice(0, 300)}`);
  }
}

/**
 * Creates the bucket when it does not exist.
 *
 * A fresh `docker compose up -d` starts an empty MinIO volume, and the very
 * first upload then fails with NoSuchBucket. Creating it here means image
 * storage is one command instead of an undocumented manual step.
 *
 * The probe is SIGNED: an anonymous HEAD returns 403 even when the bucket
 * exists (no ListBucket for anonymous callers), which would make this always try
 * to create and report the wrong state.
 */
async function ensureBucket(): Promise<'created' | 'exists'> {
  const probeUrl = new URL(`/${S3_BUCKET}`, S3_ENDPOINT);
  const probeHeaders = signRequest({ method: 'GET', url: probeUrl, payload: '' });
  const probeRes = await fetch(probeUrl, {
    method: 'GET',
    headers: { ...probeHeaders, 'User-Agent': USER_AGENT },
  });
  if (probeRes.ok) return 'exists';

  const url = new URL(`/${S3_BUCKET}`, S3_ENDPOINT);
  const headers = signRequest({ method: 'PUT', url, payload: '' });
  const res = await fetch(url, {
    method: 'PUT',
    headers: { ...headers, 'User-Agent': USER_AGENT },
  });
  // 409 BucketAlreadyOwnedByYou: it already exists (or a concurrent run won).
  if (res.ok) return 'created';
  if (res.status === 409) return 'exists';

  const body = await res.text().catch(() => '');
  fail(`CreateBucket failed: HTTP ${res.status} ${body.slice(0, 300)}`);
}

async function main() {
  const url = new URL(S3_ENDPOINT);
  console.log(`bucket   : ${S3_BUCKET}`);
  console.log(`endpoint : ${url.protocol}//${url.host}`);
  console.log('');

  const bucketState = await ensureBucket();
  console.log(
    bucketState === 'created' ? '✅ Bucket created.' : '✅ Bucket exists.'
  );

  const current = await getPolicy();
  const hasGetObject =
    current !== null && current.includes('s3:GetObject') && current.includes('"*"');

  if (checkOnly) {
    console.log(
      hasGetObject
        ? '✅ Policy grants anonymous GetObject.'
        : '❌ Policy does NOT grant anonymous GetObject. Re-run without --check.'
    );
    process.exit(hasGetObject ? 0 : 1);
  }

  if (hasGetObject) {
    console.log('✅ Policy already grants anonymous GetObject.');
  } else {
    await putPolicy();
    console.log('✅ Applied public GetObject policy (bucket listing stays private).');
  }

  // The part this script cannot fix, and the part that silently breaks images.
  const base = PUBLIC_BASE_URL || S3_ENDPOINT;
  const baseUrl = new URL(base);
  const isLocal =
    baseUrl.hostname === 'localhost' ||
    baseUrl.hostname === '127.0.0.1' ||
    baseUrl.hostname === '::1';
  const isInsecure = baseUrl.protocol !== 'https:';

  console.log('');
  console.log('Image URLs will be built as:');
  console.log(`    ${base.replace(/\/+$/, '')}/${S3_BUCKET}/notifications/<id>.png`);
  console.log('');
  if (isLocal || isInsecure) {
    console.log('⚠️  This base is not usable from a real device:');
    if (isLocal) {
      console.log('   • localhost/127.0.0.1 resolves to the PHONE, not your machine.');
    }
    if (isInsecure) {
      console.log('   • plain http:// — FCM and iOS attachments want https://.');
    }
    console.log('   Set S3_PUBLIC_BASE_URL to a public HTTPS host (e.g. a tunnel');
    console.log('   hostname or your real S3/R2 bucket domain) and restart the API.');
    console.log('   The panel preview will keep working either way — that is the trap.');
  } else {
    console.log('✅ Public base looks reachable (https, not localhost).');
  }
}

main();
