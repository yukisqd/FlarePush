import { describe, it, expect, mock } from 'bun:test';
import { DeviceService } from './device.service';

describe('DeviceService (Unit)', () => {
  const mockDeviceRepo: any = {
    upsert: mock(async (data: any) => ({
      device: {
        id: 'dev-1',
        firebaseAppId: data.firebaseAppId,
        token: data.token,
        platform: data.platform,
        metadata: data.metadata || {},
        lastSeen: new Date(),
        createdAt: new Date(),
      },
      isNew: true,
    })),
    findByAppId: mock(async () => ({
      devices: [
        {
          id: 'dev-1',
          firebaseAppId: 'app-1',
          token: 'token_1234567890_abcdef',
          platform: 'android',
          metadata: {},
          lastSeen: new Date(),
          createdAt: new Date(),
        },
      ],
      total: 1,
    })),
    delete: mock(async () => true),
  };

  const mockAppRepo: any = {
    findById: mock(async (id: string) => {
      if (id === 'app-1') return { id, name: 'App 1', isActive: true };
      return null;
    }),
  };

  const service = new DeviceService(mockDeviceRepo, mockAppRepo);

  it('masks token correctly with **** + last 6 characters', () => {
    expect(service.maskToken('1234567890abcdef')).toBe('****abcdef');
    expect(service.maskToken('abc')).toBe('****abc');
    expect(service.maskToken('')).toBe('****');
  });

  it('registerDevice successfully saves and returns masked device', async () => {
    const res = await service.registerDevice({
      appId: 'app-1',
      token: 'secret_token_1234567890_abcdef',
      platform: 'android',
    });

    expect(res.device.id).toBe('dev-1');
    expect(res.device.maskedToken).toBe('****abcdef');
    expect((res.device as any).token).toBeUndefined();
    expect(res.isNew).toBe(true);
  });

  it('registerDevice throws error if app does not exist', async () => {
    await expect(
      service.registerDevice({
        appId: 'non-existent-app',
        token: 'token_1234567890',
        platform: 'ios',
      })
    ).rejects.toThrow(/not found/);
  });

  it('listDevices returns masked tokens in list', async () => {
    const res = await service.listDevices('app-1', {});
    expect(res.devices.length).toBe(1);
    expect(res.devices[0].maskedToken).toBe('****abcdef');
    expect((res.devices[0] as any).token).toBeUndefined();
    expect(res.total).toBe(1);
  });

  it('deleteDevice delegates to repository', async () => {
    const res = await service.deleteDevice('dev-1');
    expect(res).toBe(true);
    expect(mockDeviceRepo.delete).toHaveBeenCalledWith('dev-1');
  });
});
