import { describe, expect, it } from 'bun:test';
import { AuthService } from './auth.service';
import { AppError } from '../plugins/error-handler';
import type { UserRepository } from '../repositories/user.repository';

// Mock user repository
const createMockUserRepo = (users: any[] = []): UserRepository => {
  return {
    async findByEmail(email: string) {
      return users.find((u) => u.email === email) || null;
    },
    async findById(id: string) {
      return users.find((u) => u.id === id) || null;
    },
    async create(data: any) {
      const user = {
        id: 'user-uuid-1',
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      };
      users.push(user);
      return user;
    },
  } as unknown as UserRepository;
};

// Mock JWT signer
const mockJwt = {
  async sign(payload: any) {
    return `mock.jwt.${Buffer.from(JSON.stringify(payload)).toString('base64')}`;
  },
  async verify(token: string) {
    const parts = token.split('.');
    if (parts.length < 3) return null;
    return JSON.parse(Buffer.from(parts[2], 'base64').toString('utf8'));
  },
};

describe('AuthService (Unit)', () => {
  it('hashes and verifies passwords using Bun.password', async () => {
    const service = new AuthService(createMockUserRepo(), mockJwt);
    const password = 'SuperSecretPassword123!';
    const hash = await service.hashPassword(password);

    expect(hash).not.toBe(password);
    expect(hash.length).toBeGreaterThan(10);

    const isValid = await service.verifyPassword(password, hash);
    expect(isValid).toBe(true);

    const isWrongValid = await service.verifyPassword('WrongPassword', hash);
    expect(isWrongValid).toBe(false);
  });

  it('successfully logs in with valid credentials', async () => {
    const password = 'Password123!';
    const hash = await Bun.password.hash(password);
    const mockUser = {
      id: 'a0000000-0000-0000-0000-000000000001',
      email: 'admin@flarepush.internal',
      passwordHash: hash,
      role: 'admin',
      createdAt: new Date('2026-10-01T00:00:00Z'),
      updatedAt: new Date('2026-10-01T00:00:00Z'),
    };

    const repo = createMockUserRepo([mockUser]);
    const service = new AuthService(repo, mockJwt);

    const result = await service.login({
      email: 'admin@flarepush.internal',
      password: 'Password123!',
    });

    expect(result.token).toBeDefined();
    expect(result.token.startsWith('mock.jwt.')).toBe(true);
    expect(result.user.email).toBe('admin@flarepush.internal');
    expect(result.user.id).toBe(mockUser.id);
    expect(result.user.role).toBe('admin');
  });

  it('throws 401 when email does not exist', async () => {
    const repo = createMockUserRepo([]);
    const service = new AuthService(repo, mockJwt);

    expect(
      service.login({
        email: 'missing@flarepush.internal',
        password: 'Password123!',
      })
    ).rejects.toThrow(AppError);
  });

  it('throws 401 when password is wrong', async () => {
    const hash = await Bun.password.hash('CorrectPassword123!');
    const mockUser = {
      id: 'a0000000-0000-0000-0000-000000000001',
      email: 'admin@flarepush.internal',
      passwordHash: hash,
      role: 'admin',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const repo = createMockUserRepo([mockUser]);
    const service = new AuthService(repo, mockJwt);

    expect(
      service.login({
        email: 'admin@flarepush.internal',
        password: 'WrongPassword',
      })
    ).rejects.toThrow(AppError);
  });

  it('retrieves user profile by ID', async () => {
    const mockUser = {
      id: 'a0000000-0000-0000-0000-000000000001',
      email: 'admin@flarepush.internal',
      passwordHash: 'hash',
      role: 'admin',
      createdAt: new Date('2026-10-01T00:00:00Z'),
      updatedAt: new Date('2026-10-01T00:00:00Z'),
    };

    const repo = createMockUserRepo([mockUser]);
    const service = new AuthService(repo, mockJwt);

    const profile = await service.getProfile(mockUser.id);
    expect(profile.id).toBe(mockUser.id);
    expect(profile.email).toBe(mockUser.email);
  });
});
