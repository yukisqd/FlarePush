import { deviceRepository, DeviceRepository, type DeviceEntity } from '../repositories/device.repository';
import { appRepository, AppRepository } from '../repositories/app.repository';
import type { RegisterDeviceInput, DeviceResponse } from '@flare/shared';

export class DeviceService {
  constructor(
    private deviceRepo: DeviceRepository = deviceRepository,
    private appRepo: AppRepository = appRepository
  ) {}

  /**
   * Masks a device token so raw credentials are never exposed in UI or API responses.
   * Format: **** + last 6 characters
   */
  maskToken(token: string): string {
    if (!token) return '****';
    if (token.length <= 6) return '****' + token;
    return '****' + token.slice(-6);
  }

  toResponse(entity: DeviceEntity): DeviceResponse {
    return {
      id: entity.id,
      appId: entity.firebaseAppId,
      maskedToken: this.maskToken(entity.token),
      platform: entity.platform as any,
      lastSeen: entity.lastSeen.toISOString(),
      createdAt: entity.createdAt.toISOString(),
    };
  }

  async registerDevice(
    input: RegisterDeviceInput
  ): Promise<{ device: DeviceResponse; isNew: boolean }> {
    const app = await this.appRepo.findById(input.appId);
    if (!app) {
      throw new Error(`Firebase app with ID "${input.appId}" not found`);
    }

    const { device, isNew } = await this.deviceRepo.upsert({
      firebaseAppId: input.appId,
      token: input.token,
      platform: input.platform,
      metadata: input.metadata,
    });

    return {
      device: this.toResponse(device),
      isNew,
    };
  }

  async listDevices(
    appId: string,
    options: { platform?: string; limit?: number; offset?: number }
  ): Promise<{ devices: DeviceResponse[]; total: number }> {
    const app = await this.appRepo.findById(appId);
    if (!app) {
      throw new Error(`Firebase app with ID "${appId}" not found`);
    }

    const { devices, total } = await this.deviceRepo.findByAppId({
      appId,
      platform: options.platform,
      limit: options.limit,
      offset: options.offset,
    });

    return {
      devices: devices.map((d) => this.toResponse(d)),
      total,
    };
  }

  async deleteDevice(id: string): Promise<boolean> {
    return this.deviceRepo.delete(id);
  }
}

export const deviceService = new DeviceService();
