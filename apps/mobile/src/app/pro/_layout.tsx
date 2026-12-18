import { Stack } from 'expo-router';
import { useTheme } from '@/theme/ThemeProvider';

export default function ProLayout() {
  const t = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg }, animation: 'slide_from_right' }} />;
}
