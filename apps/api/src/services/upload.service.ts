import { S3Client } from 'bun';
import {
  IMAGE_EXT_BY_MIME,
  IMAGE_MAX_BYTES,
  IMAGE_MIME,
} from '@flare/shared';

export interface UploadedFile {
  bytes: Uint8Array;
  contentType: string;
  size: number;
}

export interface StorageWriter {
  putObject(key: string, bytes: Uint8Array, contentType: string): Promise<void>;
}

export interface UploadConfig {
  endpoint: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  publicBaseUrl?: string;
}

export class UploadValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UploadValidationError';
  }
}

export class UploadFailedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UploadFailedError';
  }
}

/**
 * Reads object-storage config from the environment.
 *
 * Exported so the health probe can report `s3: false` for unconfigured
 * storage without duplicating the variable list. Throws UploadFailedError
 * when anything required is missing.
 */
export function readUploadConfig(): UploadConfig {
  const endpoint = process.env.S3_ENDPOINT;
  const bucket = process.env.S3_BUCKET;
  const accessKeyId = process.env.S3_ACCESS_KEY;
  const secretAccessKey = process.env.S3_SECRET_KEY;

  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
    throw new UploadFailedError(
      'Object storage is not configured (S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY, S3_SECRET_KEY are required)'
    );
  }

  return {
    endpoint,
    bucket,
    accessKeyId,
    secretAccessKey,
    region: process.env.S3_REGION || 'us-east-1',
    publicBaseUrl: process.env.S3_PUBLIC_BASE_URL || undefined,
  };
}

class BunS3StorageWriter implements StorageWriter {
  private client: S3Client;

  constructor(config: UploadConfig) {
    this.client = new S3Client({
      endpoint: config.endpoint,
      bucket: config.bucket,
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
      region: config.region,
    });
  }

  async putObject(key: string, bytes: Uint8Array, contentType: string): Promise<void> {
    await this.client.write(key, bytes, { type: contentType });
  }
}

export class UploadService {
  private writer: StorageWriter | undefined;
  private config: UploadConfig | undefined;

  constructor(writer?: StorageWriter, config?: UploadConfig) {
    this.writer = writer;
    this.config = config;
  }

  /** Test hook: inject a mock storage writer (no real S3 writes). */
  setStorageWriter(writer: StorageWriter | undefined): void {
    this.writer = writer;
  }

  /** Test hook: inject explicit storage config (avoids env dependence). */
  setConfig(config: UploadConfig | undefined): void {
    this.config = config;
  }

  async uploadImage(file: UploadedFile): Promise<{ url: string }> {
    if (!(IMAGE_MIME as readonly string[]).includes(file.contentType)) {
      throw new UploadValidationError(
        `Unsupported image type. Allowed types: ${IMAGE_MIME.join(', ')}`
      );
    }

    if (!file.bytes || file.size > IMAGE_MAX_BYTES || file.bytes.byteLength > IMAGE_MAX_BYTES) {
      throw new UploadValidationError(
        `Image exceeds the ${IMAGE_MAX_BYTES} byte size limit`
      );
    }

    const config = this.config ?? readUploadConfig();
    const ext =
      IMAGE_EXT_BY_MIME[file.contentType as keyof typeof IMAGE_EXT_BY_MIME];
    const key = `notifications/${crypto.randomUUID()}.${ext}`;

    const writer = this.writer ?? new BunS3StorageWriter(config);
    try {
      await writer.putObject(key, file.bytes, file.contentType);
    } catch (err: unknown) {
      // Never leak credentials or internals; surface a retryable failure.
      throw new UploadFailedError('Image upload failed, please retry');
    }

    const base = (config.publicBaseUrl || config.endpoint).replace(/\/+$/, '');
    return { url: `${base}/${config.bucket}/${key}` };
  }
}

export const uploadService = new UploadService();
