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

export interface StorageDeleter {
  deleteObject(key: string): Promise<void>;
}

export interface StoredObject {
  key: string;
  sizeBytes: number | null;
  contentType: string | null;
}

export interface StorageLister {
  listObjects(): Promise<StoredObject[]>;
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

export function buildPublicUrl(config: UploadConfig, key: string): string {
  const base = (config.publicBaseUrl || config.endpoint).replace(/\/+$/, '');
  return `${base}/${config.bucket}/${key}`;
}

export class BunS3Storage implements StorageWriter, StorageDeleter, StorageLister {
  private client: S3Client;
  private config: UploadConfig;

  constructor(config: UploadConfig) {
    this.config = config;
    this.client = new S3Client({
      endpoint: config.endpoint,
      bucket: config.bucket,
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
      region: config.region,
    });
  }

  publicUrl(key: string): string {
    return buildPublicUrl(this.config, key);
  }

  async putObject(key: string, bytes: Uint8Array, contentType: string): Promise<void> {
    await this.client.write(key, bytes, { type: contentType });
  }

  async deleteObject(key: string): Promise<void> {
    await this.client.delete(key);
  }

  async listObjects(): Promise<StoredObject[]> {
    const objects: StoredObject[] = [];
    let continuationToken: string | undefined;
    do {
      const page = await this.client.list(continuationToken ? { continuationToken } : undefined);
      for (const item of page.contents ?? []) {
        objects.push({
          key: item.key,
          sizeBytes: typeof item.size === 'number' ? item.size : null,
          contentType: (item as { type?: string }).type ?? null,
        });
      }
      continuationToken = page.isTruncated ? page.nextContinuationToken : undefined;
    } while (continuationToken);
    return objects;
  }
}

export class UploadService {
  private writer: StorageWriter | undefined;
  private config: UploadConfig | undefined;

  constructor(writer?: StorageWriter, config?: UploadConfig) {
    this.writer = writer;
    this.config = config;
  }

  setStorageWriter(writer: StorageWriter | undefined): void {
    this.writer = writer;
  }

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

    const writer = this.writer ?? new BunS3Storage(config);
    try {
      await writer.putObject(key, file.bytes, file.contentType);
    } catch (err: unknown) {
      throw new UploadFailedError('Image upload failed, please retry');
    }

    return { url: buildPublicUrl(config, key) };
  }
}

export const uploadService = new UploadService();
