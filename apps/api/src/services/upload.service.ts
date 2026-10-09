import { S3Client } from 'bun';
import {
  IMAGE_EXT_BY_MIME,
  IMAGE_MAX_BYTES,
  IMAGE_MIME,
} from '@flare/shared';
import { imageService, type ImageService } from './image.service';
import type { ImageEntity } from '../repositories/image.repository';

export interface UploadedFile {
  bytes: Uint8Array;
  contentType: string;
  size: number;
}

export interface StorageWriter {
  putObject(key: string, bytes: Uint8Array, contentType: string): Promise<void>;
  deleteObject(key: string): Promise<void>;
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
  constructor(
    private writer?: StorageWriter,
    private config?: UploadConfig,
    // A closure, not a value: image.service.ts imports this module for
    // BunS3Storage, and reading the singleton here at module-eval time would be
    // a TDZ error whenever this module is the one being initialised.
    private images: () => ImageService = () => imageService,
  ) {}

  setStorageWriter(writer: StorageWriter | undefined): void {
    this.writer = writer;
  }

  setConfig(config: UploadConfig | undefined): void {
    this.config = config;
  }

  async uploadImage(
    file: UploadedFile,
    options: { expiresInHours?: number } = {},
  ): Promise<{ url: string; image: ImageEntity }> {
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

    const url = buildPublicUrl(config, key);
    const expiresAt =
      options.expiresInHours === undefined
        ? null
        : new Date(Date.now() + options.expiresInHours * 3_600_000);

    try {
      const image = await this.images().recordUpload({
        key,
        url,
        contentType: file.contentType,
        size: file.size,
        expiresAt,
      });
      return { url, image };
    } catch {
      // Roll the object back. An orphan in the bucket is invisible until
      // someone runs Sync; a 500 the operator sees and retries is not.
      await writer.deleteObject(key).catch(() => {});
      throw new UploadFailedError('Image upload failed, please retry');
    }
  }
}

export const uploadService = new UploadService();
