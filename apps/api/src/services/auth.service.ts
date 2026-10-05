import { AppError } from '../plugins/error-handler';
import { userRepository, type UserRepository } from '../repositories/user.repository';
import type { LoginRequest, UserResponse } from '@flare/shared';

export interface JwtSigner {
  sign(payload: Record<string, unknown>): Promise<string>;
  verify(token?: string): Promise<Record<string, unknown> | null | false>;
}

export class AuthService {
  constructor(
    private userRepo: UserRepository = userRepository,
    private jwtSigner?: JwtSigner
  ) {}

  async hashPassword(password: string): Promise<string> {
    return await Bun.password.hash(password, {
      algorithm: 'bcrypt',
      cost: 10,
    });
  }

  async verifyPassword(password: string, hash: string): Promise<boolean> {
    return await Bun.password.verify(password, hash);
  }

  async login(
    credentials: LoginRequest,
    jwtSignerOverride?: JwtSigner
  ): Promise<{ token: string; user: UserResponse }> {
    const user = await this.userRepo.findByEmail(credentials.email);
    if (!user) {
      throw new AppError('INVALID_CREDENTIALS', 'Invalid email or password', 401);
    }

    const isValid = await this.verifyPassword(credentials.password, user.passwordHash);
    if (!isValid) {
      throw new AppError('INVALID_CREDENTIALS', 'Invalid email or password', 401);
    }

    const signer = jwtSignerOverride || this.jwtSigner;
    if (!signer) {
      throw new AppError('INTERNAL_ERROR', 'JWT signer not configured', 500);
    }

    const token = await signer.sign({
      id: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role as any,
        createdAt: user.createdAt.toISOString(),
      },
    };
  }

  async getProfile(userId: string): Promise<UserResponse> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new AppError('NOT_FOUND', 'User not found', 404);
    }

    return {
      id: user.id,
      email: user.email,
      role: user.role as any,
      createdAt: user.createdAt.toISOString(),
    };
  }
}

export const authService = new AuthService();
