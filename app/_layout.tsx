import '../global.css';
import { useEffect } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Stack, router, type ErrorBoundaryProps } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useColorScheme } from 'nativewind';
import { useAuthStore } from '../src/store/useAuthStore';
import { useSettingsStore } from '../src/store/useSettingsStore';
import { startNetworkSyncListener } from '../src/lib/sync';

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <SafeAreaProvider>
      <View className="flex-1 bg-slate-900 items-center justify-center p-6">
        <View className="bg-slate-800 border border-slate-700/80 rounded-3xl p-8 w-full max-w-sm items-center shadow-2xl">
          <Text className="text-5xl mb-4">⚠️</Text>
          <Text className="text-white text-xl font-bold text-center mb-2">程序遇到了一点小状况</Text>
          <Text className="text-slate-400 text-center text-sm mb-6 leading-6" numberOfLines={4}>
            {error?.message || '发生未知运行时错误，请重试或尝试返回。'}
          </Text>
          
          <View className="w-full gap-3">
            <TouchableOpacity
              onPress={retry}
              className="bg-indigo-600 rounded-2xl py-3.5 items-center shadow-md active:bg-indigo-700"
            >
              <Text className="text-white font-semibold text-base">🔄 重新尝试加载</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.replace('/(tabs)')}
              className="bg-slate-700 rounded-2xl py-3.5 items-center active:bg-slate-600"
            >
              <Text className="text-slate-300 font-semibold text-base">🏠 返回主页</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </SafeAreaProvider>
  );
}

export default function RootLayout() {
  const initialize = useAuthStore((s) => s.initialize);
  const loadSettings = useSettingsStore((s) => s.load);
  // NativeWind v4 requires useColorScheme to be called in the root on web
  // so it can apply the 'dark' class to the document root
  const { setColorScheme } = useColorScheme();

  useEffect(() => {
    // Load persisted settings FIRST so they're available before any screen renders
    loadSettings();
    initialize();
    startNetworkSyncListener();
    // Force dark mode (matches our dark design)
    setColorScheme('dark');
  }, []);

  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="learn" options={{ animation: 'slide_from_right' }} />
        </Stack>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}
