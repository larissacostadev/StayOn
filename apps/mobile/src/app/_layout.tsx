import { Doto_900Black } from '@expo-google-fonts/doto';
import { Outfit_400Regular, Outfit_500Medium, Outfit_600SemiBold } from '@expo-google-fonts/outfit';
import { QueryClient, QueryClientProvider, useQueryClient, onlineManager } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { router, Stack, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApiError } from '@/api/client';
import { loadSession, useSession } from '@/api/session';
import { OfflineBanner, ToastProvider } from '@/components/Feedback';
import { installWebAlert, WebAlertHost } from '@/components/WebAlert';

installWebAlert();
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { brand } from '@/theme/tokens';

/** When the session ends (sign out, expired, revoked on another device), clear the data and go to the start. */
function AuthWatcher() {
  const { ready, session } = useSession();
  const qc = useQueryClient();
  const had = useRef(false);
  const segments = useSegments();
  // Signed-out screens: the onboarding group (welcome, sign in, sign up, password recovery), the legal texts and the gate.
  const open = !segments.length || segments[0] === 'onboarding' || segments[0] === 'legal';
  useEffect(() => {
    if (!ready) return;
    if (session) { had.current = true; return; }
    if (had.current) { had.current = false; qc.clear(); router.replace('/onboarding'); }
    else if (!open) router.replace('/onboarding');
  }, [ready, session, qc, open]);
  return null;
}

function Root() {
  const t = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <StatusBar style={t.mode === 'dark' ? 'light' : 'dark'} />
      <AuthWatcher />
      <OfflineBanner />
      <ToastProvider>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg }, animation: 'slide_from_right' }}>
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
          <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
          <Stack.Screen name="treino-ao-vivo" options={{ gestureEnabled: false, animation: 'slide_from_bottom' }} />
          <Stack.Screen name="descanso" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        </Stack>
        <WebAlertHost />
      </ToastProvider>
    </View>
  );
}

export default function RootLayout() {
  const [client] = useState(() => new QueryClient({
    defaultOptions: {
      // Retry only network failures and server errors; a 4xx (no session, not found, invalid) won't change by retrying.
      // networkMode 'always': without internet a query fails with a clear message (or keeps its cached data)
      // instead of waiting paused, which screens would read as "empty".
      queries: { networkMode: 'always', staleTime: 15_000, retry: (n, e) => n < 2 && onlineManager.isOnline() && (!(e instanceof ApiError) || e.status === 0 || e.status >= 500) },
      // Actions fail right away when offline (with a clear message) instead of waiting with a spinner.
      mutations: { retry: false, networkMode: 'always' },
    },
  }));
  const [loaded] = useFonts({ Outfit_400Regular, Outfit_500Medium, Outfit_600SemiBold, Doto_900Black });
  const { ready } = useSession();
  useEffect(() => { void loadSession(); }, []);
  if (!loaded || !ready) return <View style={{ flex: 1, backgroundColor: brand.creme }} />;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={client}>
          <ThemeProvider>
            <Root />
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
