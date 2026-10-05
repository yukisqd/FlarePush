import { useAuth } from '../../src/features/auth/useAuth';

export default defineNuxtRouteMiddleware((to) => {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated.value && to.path !== '/login') {
    return navigateTo('/login');
  }

  if (isAuthenticated.value && to.path === '/login') {
    return navigateTo('/');
  }
});
