import { describe, it, expect } from 'bun:test';
import { CryptoService } from './crypto.service';

describe('CryptoService', () => {
  const testKeyHex = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  const cryptoService = new CryptoService(testKeyHex);

  it('should encrypt and decrypt a string successfully (roundtrip)', () => {
    const plaintext = JSON.stringify({
      project_id: 'test-project',
      private_key: '-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkqhkiG9w0BAQEFAASC...',
      client_email: 'firebase-adminsdk@test-project.iam.gserviceaccount.com',
    });

    const encrypted = cryptoService.encrypt(plaintext);
    expect(typeof encrypted).toBe('string');
    expect(encrypted).not.toBe(plaintext);

    const decrypted = cryptoService.decrypt(encrypted);
    expect(decrypted).toBe(plaintext);
  });

  it('should format output as iv:tag:ciphertext in base64', () => {
    const plaintext = 'sensitive-credentials-payload';
    const encrypted = cryptoService.encrypt(plaintext);

    const parts = encrypted.split(':');
    expect(parts.length).toBe(3);

    const [ivB64, tagB64, cipherB64] = parts;
    const iv = Buffer.from(ivB64, 'base64');
    const tag = Buffer.from(tagB64, 'base64');
    const ciphertext = Buffer.from(cipherB64, 'base64');

    expect(iv.length).toBe(12); // Standard 96-bit AES-GCM IV
    expect(tag.length).toBe(16); // Standard 128-bit authentication tag
    expect(ciphertext.length).toBeGreaterThan(0);
  });

  it('should generate distinct ciphertexts for identical plaintexts (random IVs)', () => {
    const plaintext = 'repeat-secret';
    const encrypted1 = cryptoService.encrypt(plaintext);
    const encrypted2 = cryptoService.encrypt(plaintext);

    expect(encrypted1).not.toBe(encrypted2);
    expect(cryptoService.decrypt(encrypted1)).toBe(plaintext);
    expect(cryptoService.decrypt(encrypted2)).toBe(plaintext);
  });

  it('should fail decryption if ciphertext or tag is tampered with', () => {
    const plaintext = 'unaltered-payload';
    const encrypted = cryptoService.encrypt(plaintext);
    const parts = encrypted.split(':');

    // Tamper tag
    const tamperedTag = Buffer.from('x'.repeat(16)).toString('base64');
    const tampered = `${parts[0]}:${tamperedTag}:${parts[2]}`;

    expect(() => cryptoService.decrypt(tampered)).toThrow();
  });

  it('should throw an error if encrypted string is malformed', () => {
    expect(() => cryptoService.decrypt('invalid-string')).toThrow(/Invalid encrypted format/);
    expect(() => cryptoService.decrypt('part1:part2')).toThrow(/Invalid encrypted format/);
  });

  it('should reject invalid encryption keys', () => {
    expect(() => new CryptoService('too-short-key')).toThrow(/ENCRYPTION_KEY must be 32 bytes/);
  });
});
