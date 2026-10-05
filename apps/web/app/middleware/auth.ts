import { useAuth } from '../../src/features/auth/useAuth';

export default defineNuxtRouteMiddleware((to) => {
  const { isAuthenticated } = useAuth();
  console.log('[Auth Middleware] checking path:', to.path, 'authenticated:', isAuthenticated.value);

  if (!isAuthenticated.value && to.path !== '/login') {
    return navigateTo('/login');
  }

  if (isAuthenticated.value && to.path === '/login') {
    return navigateTo('/');
  }
});
