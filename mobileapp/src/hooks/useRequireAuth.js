import { useEffect } from 'react';
import { useRouter, usePathname } from 'expo-router';
import { useAuthContext } from '../context/AuthContext';

const PUBLIC_ROUTES = [
  '/login',
  '/signup',
  '/forgot-password',
  '/verify-email',
];

export function useRequireAuth({ adminOnly = false } = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, isLoading, user } = useAuthContext();

  useEffect(() => {
    if (isLoading) return;

    const isPublic = PUBLIC_ROUTES.some((r) => pathname?.startsWith(r))
      || pathname?.startsWith('/reset-password')
      || pathname?.startsWith('/confirmation');

    if (!isAuthenticated && !isPublic) {
      router.replace('/login');
      return;
    }

    if (isAuthenticated && user && !user.onboardingDone && pathname !== '/onboarding') {
      if (!isPublic) router.replace('/onboarding');
      return;
    }

    if (isAuthenticated && user?.onboardingDone && pathname === '/onboarding') {
      router.replace('/(tabs)/dashboard');
      return;
    }

    if (adminOnly && user?.role !== 'admin') {
      router.replace('/(tabs)/dashboard');
    }
  }, [isAuthenticated, isLoading, user, pathname, adminOnly, router]);

  return { isAuthenticated, isLoading, user };
}

export function getUserInitials(user) {
  if (user?.firstName || user?.lastName) {
    return `${user.firstName?.charAt(0) || ''}${user.lastName?.charAt(0) || ''}`.toUpperCase() || 'AI';
  }
  const name = user?.name || user?.email || 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}
