import type { LoginRequest, UserResponse } from '@flare/shared';
import { apiFetch } from '../../shared/api/client';

export function useAuth() {
  const token = useCookie<string | null>('auth_token', {
    maxAge: 60 * 60 * 24 * 7, // 7 days
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });

  const user = useState<UserResponse | null>('auth_user', () => null);
  const isLoading = useState<boolean>('auth_loading', () => false);
  const error = useState<string | null>('auth_error', () => null);

  const isAuthenticated = computed(() => !!token.value);

  async function login(credentials: LoginRequest) {
    isLoading.value = true;
    error.value = null;

    try {
      const res = await apiFetch<{ token: string; user: UserResponse }>('/api/v1/auth/login', {
        method: 'POST',
        body: credentials,
      });

      token.value = res.token;
      user.value = res.user;

      await navigateTo('/');
      return res;
    } catch (err: any) {
      const msg = err?.data?.error?.message || err?.message || 'Login failed';
      error.value = msg;
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function fetchProfile() {
    if (!token.value) {
      user.value = null;
      return null;
    }

    try {
      const res = await apiFetch<{ user: UserResponse }>('/api/v1/auth/me');
      user.value = res.user;
      return res.user;
    } catch (err) {
      token.value = null;
      user.value = null;
      return null;
    }
  }

  async function logout() {
    try {
      await apiFetch('/api/v1/auth/logout', { method: 'POST' });
    } catch {
      // Ignore logout errors
    } finally {
      token.value = null;
      user.value = null;
      await navigateTo('/login');
    }
  }

  return {
    token,
    user,
    isLoading,
    error,
    isAuthenticated,
    login,
    fetchProfile,
    logout,
  };
}
