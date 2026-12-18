import { Archivo_400Regular, Archivo_500Medium, Archivo_600SemiBold, Archivo_700Bold } from '@expo-google-fonts/archivo';
import { SairaCondensed_800ExtraBold, SairaCondensed_900Black } from '@expo-google-fonts/saira-condensed';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastProvider } from '@/components/Feedback';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

function Root() {
  const t = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <StatusBar style={t.mode === 'dark' ? 'light' : 'dark'} />
      <ToastProvider>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg }, animation: 'slide_from_right' }}>
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
          <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
          <Stack.Screen name="treino-ao-vivo" options={{ gestureEnabled: false, animation: 'slide_from_bottom' }} />
          <Stack.Screen name="descanso" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        </Stack>
      </ToastProvider>
    </View>
  );
}

export default function RootLayout() {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: 1 } } }));
  const [loaded] = useFonts({ SairaCondensed_900Black, SairaCondensed_800ExtraBold, Archivo_400Regular, Archivo_500Medium, Archivo_600SemiBold, Archivo_700Bold });
  if (!loaded) return <View style={{ flex: 1, backgroundColor: '#200D06' }} />;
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
