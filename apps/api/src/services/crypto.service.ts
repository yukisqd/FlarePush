import { randomBytes, createCipheriv, createDecipheriv } from 'crypto';

export class CryptoService {
  private key: Buffer;

  constructor(encryptionKey?: string) {
    const rawKey =
      encryptionKey ||
      process.env.ENCRYPTION_KEY ||
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    this.key = this.parseKey(rawKey);
  }

  private parseKey(rawKey: string): Buffer {
    if (rawKey.length === 64 && /^[0-9a-fA-F]+$/.test(rawKey)) {
      return Buffer.from(rawKey, 'hex');
    }
    const buf = Buffer.from(rawKey, 'utf-8');
    if (buf.length === 32) return buf;

    try {
      const b64 = Buffer.from(rawKey, 'base64');
      if (b64.length === 32) return b64;
    } catch {
      // ignore
    }

    throw new Error('ENCRYPTION_KEY must be 32 bytes (or 64 hex characters)');
  }

  encrypt(plaintext: string): string {
    const iv = randomBytes(12); // Standard 12-byte IV for AES-GCM
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();

    return `${iv.toString('base64')}:${tag.toString('base64')}:${ciphertext.toString('base64')}`;
  }

  decrypt(encrypted: string): string {
    const parts = encrypted.split(':');
    if (parts.length !== 3) {
      throw new Error('Invalid encrypted format. Expected iv:tag:ciphertext');
    }

    const [ivB64, tagB64, cipherB64] = parts;
    const iv = Buffer.from(ivB64, 'base64');
    const tag = Buffer.from(tagB64, 'base64');
    const ciphertext = Buffer.from(cipherB64, 'base64');

    const decipher = createDecipheriv('aes-256-gcm', this.key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);

    return decrypted.toString('utf8');
  }
}

export const cryptoService = new CryptoService();
