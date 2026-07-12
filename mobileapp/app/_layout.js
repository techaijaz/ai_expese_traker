import React, { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { Slot, useRouter, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts as useManropeFonts } from '@expo-google-fonts/manrope/useFonts';
import { useFonts as useInterFonts } from '@expo-google-fonts/inter/useFonts';
import Manrope_400Regular from '@expo-google-fonts/manrope/400Regular/Manrope_400Regular.ttf';
import Manrope_600SemiBold from '@expo-google-fonts/manrope/600SemiBold/Manrope_600SemiBold.ttf';
import Manrope_700Bold from '@expo-google-fonts/manrope/700Bold/Manrope_700Bold.ttf';
import Manrope_800ExtraBold from '@expo-google-fonts/manrope/800ExtraBold/Manrope_800ExtraBold.ttf';
import Inter_400Regular from '@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf';
import Inter_500Medium from '@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf';
import Inter_600SemiBold from '@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuthContext } from '../src/context/AuthContext';
import { ThemeProvider, useTheme } from '../src/context/ThemeContext';
import OfflineBanner from '../src/components/common/OfflineBanner';
import ErrorBoundary from '../src/components/common/ErrorBoundary';
import SmsImportRunner from '../src/hooks/useSmsImport';
import '../global.css';
import '../src/i18n';

function AuthGate({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, isLoading, user } = useAuthContext();

  useEffect(() => {
    if (isLoading) return;

    const publicRoutes = ['/login', '/signup', '/forgot-password', '/verify-email'];
    const isPublic =
      publicRoutes.includes(pathname) ||
      pathname?.startsWith('/reset-password') ||
      pathname?.startsWith('/confirmation');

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
    }

    if (pathname?.startsWith('/admin') && user?.role !== 'admin') {
      router.replace('/(tabs)/dashboard');
    }
  }, [isAuthenticated, isLoading, user, pathname, router]);

  if (isLoading) {
    return (
      <View className="flex-1 bg-bg items-center justify-center">
        <ActivityIndicator size="large" color="#7C5CFC" />
      </View>
    );
  }

  return children;
}

function RootShell() {
  const { resolvedMode, colors } = useTheme();
  const [manropeLoaded] = useManropeFonts({
    Manrope_400Regular,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });
  const [interLoaded] = useInterFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });
  const fontsLoaded = manropeLoaded && interLoaded;

  // #region agent log
  useEffect(() => {
    fetch('http://127.0.0.1:7586/ingest/4a3db83f-37f8-4f4c-b0bc-dab680befbd6', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Debug-Session-Id': 'ab13c3' },
      body: JSON.stringify({
        sessionId: 'ab13c3',
        runId: 'post-fix',
        hypothesisId: 'B',
        location: 'app/_layout.js:RootShell',
        message: 'Font load status',
        data: { manropeLoaded, interLoaded, fontsLoaded },
        timestamp: Date.now(),
      }),
    }).catch(() => {});
  }, [manropeLoaded, interLoaded, fontsLoaded]);
  // #endregion

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style={resolvedMode === 'light' ? 'dark' : 'light'} />
      <OfflineBanner />
      <AuthGate>
        <SmsImportRunner />
        <Slot />
      </AuthGate>
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <AuthProvider>
          <ThemeProvider>
            <RootShell />
          </ThemeProvider>
        </AuthProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
