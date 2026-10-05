import { initializeApp, cert, getApps, type App } from 'firebase-admin/app';
import { appRepository, AppRepository } from '../repositories/app.repository';
import { cryptoService, CryptoService } from './crypto.service';
import { ServiceAccountJsonSchema, type ServiceAccountJson } from '@flare/shared';

export type FirebaseAppInitializer = (credentials: ServiceAccountJson, appName: string) => App;

export class FirebaseService {
  private appInstances = new Map<string, App>();

  constructor(
    private repo: AppRepository = appRepository,
    private crypto: CryptoService = cryptoService,
    private initializer: FirebaseAppInitializer = (credentials, appName) =>
      initializeApp(
        {
          credential: cert(credentials as any),
          projectId: credentials.project_id,
        },
        appName
      )
  ) {}

  /**
   * Validates service account JSON string and returns parsed object.
   */
  validateServiceAccountJson(jsonString: string): ServiceAccountJson {
    try {
      const parsed = JSON.parse(jsonString);
      return ServiceAccountJsonSchema.parse(parsed);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Invalid JSON';
      throw new Error(`Service account validation failed: ${msg}`);
    }
  }

  /**
   * Retrieves or initializes a cached firebase-admin App instance.
   * Credentials decrypted strictly in-memory.
   */
  async getAppClient(firebaseAppId: string): Promise<App> {
    const cached = this.appInstances.get(firebaseAppId);
    if (cached) {
      return cached;
    }

    const appName = `app_${firebaseAppId}`;
    const existing = getApps().find((a) => a.name === appName);
    if (existing) {
      this.appInstances.set(firebaseAppId, existing);
      return existing;
    }

    const appEntity = await this.repo.findById(firebaseAppId);
    if (!appEntity) {
      throw new Error(`Firebase app not found: ${firebaseAppId}`);
    }

    if (!appEntity.isActive) {
      throw new Error(`Firebase app is inactive: ${firebaseAppId}`);
    }

    try {
      const decryptedJson = this.crypto.decrypt(appEntity.credentialsEncrypted);
      const credentials = JSON.parse(decryptedJson) as ServiceAccountJson;

      const appClient = this.initializer(credentials, appName);
      this.appInstances.set(firebaseAppId, appClient);
      return appClient;
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      if (
        errMsg.includes('auth/invalid-credential') ||
        errMsg.includes('certificate') ||
        errMsg.includes('private key')
      ) {
        await this.repo.update(firebaseAppId, { isActive: false });
        const sanitizedMsg = errMsg.replace(
          /-----BEGIN[A-Z\s_-]+-----[\s\S]+?-----END[A-Z\s_-]+-----/g,
          '[REDACTED_PRIVATE_KEY]'
        );
        console.error(
          `[FirebaseService] Deactivated app ${firebaseAppId} due to credential error:`,
          sanitizedMsg
        );
      }
      throw err;
    }
  }

  /**
   * Marks an app inactive when an error indicates unusable service-account
   * credentials. Used by the push worker's topic path, where the failure can
   * surface at send time rather than at app initialization. Returns true when
   * the app was deactivated.
   */
async deactivateForCredentialError(
    firebaseAppId: string,
    err: unknown
  ): Promise<boolean> {
    const errMsg = err instanceof Error ? err.message : String(err);
    const looksLikeCredentialError =
      errMsg.includes('auth/invalid-credential') ||
      errMsg.includes('credential') ||
      errMsg.includes('certificate') ||
      errMsg.includes('private key');

    if (!looksLikeCredentialError) return false;

    await this.repo.update(firebaseAppId, { isActive: false });
    const sanitizedMsg = errMsg.replace(
      /-----BEGIN[A-Z\s_-]+-----[\s\S]+?-----END[A-Z\s_-]+-----/g,
      '[REDACTED_PRIVATE_KEY]'
    );
    console.error(
      `[FirebaseService] Deactivated app ${firebaseAppId} due to credential error:`,
      sanitizedMsg
    );
    return true;
  }

  /**
   * Cleans up initialized admin App on deletion or credential change.
   */
  async removeAppClient(firebaseAppId: string): Promise<void> {
    const cached = this.appInstances.get(firebaseAppId);
    if (cached) {
      try {
        await (cached as any).delete?.();
      } catch {
        // Ignore deletion errors
      }
      this.appInstances.delete(firebaseAppId);
    }
  }

  /**
   * Clear all cached instances (useful for testing)
   */
  clearCache(): void {
    this.appInstances.clear();
  }
}

export const firebaseService = new FirebaseService();
