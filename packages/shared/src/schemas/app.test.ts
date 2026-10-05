import { describe, it, expect } from 'bun:test';
import {
  ServiceAccountJsonSchema,
  CreateAppRequestSchema,
  UpdateAppRequestSchema,
} from './index';

describe('ServiceAccountJsonSchema', () => {
  const validServiceAccount = {
    type: 'service_account',
    project_id: 'flarepush-test-project',
    private_key_id: 'abcd1234efgh5678',
    private_key: '-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQC...\n-----END PRIVATE KEY-----\n',
    client_email: 'firebase-adminsdk-test@flarepush-test-project.iam.gserviceaccount.com',
    client_id: '1234567890',
    auth_uri: 'https://accounts.google.com/o/oauth2/auth',
    token_uri: 'https://oauth2.googleapis.com/token',
  };

  it('should validate a valid service account JSON object', () => {
    const result = ServiceAccountJsonSchema.safeParse(validServiceAccount);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.project_id).toBe('flarepush-test-project');
      expect(result.data.client_email).toBe(validServiceAccount.client_email);
    }
  });

  it('should fail if project_id is missing or empty', () => {
    const invalid = { ...validServiceAccount, project_id: '' };
    const result = ServiceAccountJsonSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });

  it('should fail if private_key is missing or empty', () => {
    const invalid = { ...validServiceAccount, private_key: '' };
    const result = ServiceAccountJsonSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });

  it('should fail if client_email is invalid or missing', () => {
    const invalid = { ...validServiceAccount, client_email: 'not-an-email' };
    const result = ServiceAccountJsonSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });

  it('should allow additional service account metadata fields (passthrough)', () => {
    const extended = { ...validServiceAccount, custom_prop: 'allowed' };
    const result = ServiceAccountJsonSchema.safeParse(extended);
    expect(result.success).toBe(true);
  });
});

describe('CreateAppRequestSchema', () => {
  const validServiceAccount = {
    project_id: 'flarepush-test-project',
    private_key: '-----BEGIN PRIVATE KEY-----\ntest\n-----END PRIVATE KEY-----',
    client_email: 'admin@flarepush-test-project.iam.gserviceaccount.com',
  };

  it('should validate a complete create app request', () => {
    const payload = {
      name: 'FlarePush Production',
      firebaseProjectId: 'flarepush-test-project',
      serviceAccountJson: JSON.stringify(validServiceAccount),
    };

    const result = CreateAppRequestSchema.safeParse(payload);
    expect(result.success).toBe(true);
  });

  it('should infer firebaseProjectId if not provided explicitly', () => {
    const payload = {
      name: 'FlarePush Staging',
      serviceAccountJson: JSON.stringify(validServiceAccount),
    };

    const result = CreateAppRequestSchema.safeParse(payload);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.firebaseProjectId).toBe('flarepush-test-project');
    }
  });

  it('should reject invalid JSON string', () => {
    const payload = {
      name: 'Bad App',
      serviceAccountJson: '{ not valid json }',
    };

    const result = CreateAppRequestSchema.safeParse(payload);
    expect(result.success).toBe(false);
  });

  it('should reject valid JSON missing required service account properties', () => {
    const payload = {
      name: 'Incomplete App',
      serviceAccountJson: JSON.stringify({ project_id: 'foo' }), // missing private_key and client_email
    };

    const result = CreateAppRequestSchema.safeParse(payload);
    expect(result.success).toBe(false);
  });
});

describe('UpdateAppRequestSchema', () => {
  it('should validate updating name only', () => {
    const result = UpdateAppRequestSchema.safeParse({ name: 'Updated App Name' });
    expect(result.success).toBe(true);
  });

  it('should validate updating isActive toggle', () => {
    const result = UpdateAppRequestSchema.safeParse({ isActive: false });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.isActive).toBe(false);
    }
  });

  it('should reject empty name', () => {
    const result = UpdateAppRequestSchema.safeParse({ name: '' });
    expect(result.success).toBe(false);
  });
});
