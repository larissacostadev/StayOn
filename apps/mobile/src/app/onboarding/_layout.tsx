import { Stack } from 'expo-router';
import { OnboardingProvider } from '@/lib/onboarding';
import { useTheme } from '@/theme/ThemeProvider';

export default function OnboardingLayout() {
  const t = useTheme();
  return (
    <OnboardingProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg }, animation: 'slide_from_right' }} />
    </OnboardingProvider>
  );
}
