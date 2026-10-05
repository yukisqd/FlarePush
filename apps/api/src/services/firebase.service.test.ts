import { describe, it, expect, mock, beforeEach } from 'bun:test';
import { FirebaseService } from './firebase.service';
import type { App } from 'firebase-admin/app';

describe('FirebaseService', () => {
  let mockRepo: any;
  let mockCrypto: any;
  let mockInitializer: any;
  let service: FirebaseService;

  const validServiceAccount = {
    project_id: 'test-firebase-proj',
    private_key: '-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkqhkiG9w0BAQEFAASC\n-----END PRIVATE KEY-----\n',
    client_email: 'service-acc@test-firebase-proj.iam.gserviceaccount.com',
  };

  beforeEach(() => {
    mockRepo = {
      findById: mock(async (id: string) => ({
        id,
        name: 'Test App',
        firebaseProjectId: 'test-firebase-proj',
        credentialsEncrypted: 'iv:tag:cipher',
        isActive: true,
      })),
      update: mock(async () => {}),
    };

    mockCrypto = {
      decrypt: mock(() => JSON.stringify(validServiceAccount)),
    };

    const mockAppInstance = { name: 'app_123', delete: mock(async () => {}) } as unknown as App;
    mockInitializer = mock(() => mockAppInstance);

    service = new FirebaseService(mockRepo, mockCrypto, mockInitializer);
  });

  it('validateServiceAccountJson validates correct JSON structure', () => {
    const res = service.validateServiceAccountJson(JSON.stringify(validServiceAccount));
    expect(res.project_id).toBe('test-firebase-proj');
  });

  it('validateServiceAccountJson throws on invalid structure', () => {
    expect(() => service.validateServiceAccountJson('{"bad": true}')).toThrow();
  });

  it('getAppClient caches initialized app instance in in-memory Map', async () => {
    const client1 = await service.getAppClient('123');
    expect(client1.name).toBe('app_123');
    expect(mockInitializer).toHaveBeenCalledTimes(1);

    // Second call should return cached instance without calling initializer again
    const client2 = await service.getAppClient('123');
    expect(client2).toBe(client1);
    expect(mockInitializer).toHaveBeenCalledTimes(1);
  });

  it('getAppClient throws if app is inactive', async () => {
    mockRepo.findById = mock(async (id: string) => ({
      id,
      name: 'Inactive App',
      firebaseProjectId: 'inactive-proj',
      credentialsEncrypted: 'iv:tag:cipher',
      isActive: false,
    }));

    await expect(service.getAppClient('inactive-id')).rejects.toThrow(/inactive/);
  });

  it('getAppClient marks app inactive on invalid credential error', async () => {
    mockInitializer = mock(() => {
      throw new Error('auth/invalid-credential: The certificate was malformed');
    });
    service = new FirebaseService(mockRepo, mockCrypto, mockInitializer);

    await expect(service.getAppClient('app-err-1')).rejects.toThrow();
    expect(mockRepo.update).toHaveBeenCalledWith('app-err-1', { isActive: false });
  });

  it('removeAppClient removes app instance from cache', async () => {
    const client = await service.getAppClient('123');
    expect(mockInitializer).toHaveBeenCalledTimes(1);

    await service.removeAppClient('123');

    // Next getAppClient will re-initialize
    await service.getAppClient('123');
    expect(mockInitializer).toHaveBeenCalledTimes(2);
  });
});
