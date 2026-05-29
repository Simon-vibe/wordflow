import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert,
} from 'react-native';
import { Link, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../src/store/useAuthStore';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { login, skipLogin, isLoading, error, clearError } = useAuthStore();

  async function handleLogin() {
    if (!email.trim() || !password) return;
    clearError();
    const ok = await login(email.trim(), password);
    if (ok) {
      router.replace('/(tabs)');
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-900">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <View className="flex-1 px-6 justify-center">
          {/* Logo */}
          <View className="mb-12 items-center">
            <Text className="text-5xl font-bold text-white tracking-widest">WordFlow</Text>
            <Text className="text-slate-400 mt-2 text-base">每天 10 分钟，词汇量飞升</Text>
          </View>

          {/* Error */}
          {error ? (
            <View className="mb-4 bg-red-500/20 border border-red-500/40 rounded-xl px-4 py-3">
              <Text className="text-red-400 text-sm">{error}</Text>
            </View>
          ) : null}

          {/* Form */}
          <View className="gap-3">
            <View className="bg-slate-800 rounded-xl border border-slate-700 px-4 py-3">
              <Text className="text-slate-400 text-xs mb-1">邮箱</Text>
              <TextInput
                className="text-white text-base"
                placeholder="your@email.com"
                placeholderTextColor="#64748b"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
              />
            </View>

            <View className="bg-slate-800 rounded-xl border border-slate-700 px-4 py-3">
              <Text className="text-slate-400 text-xs mb-1">密码</Text>
              <TextInput
                className="text-white text-base"
                placeholder="至少 8 位"
                placeholderTextColor="#64748b"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoComplete="password"
              />
            </View>

            <TouchableOpacity
              onPress={handleLogin}
              disabled={isLoading || !email || !password}
              className="bg-indigo-600 rounded-xl py-4 items-center mt-2"
              style={{ opacity: isLoading || !email || !password ? 0.6 : 1 }}
            >
              {isLoading ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text className="text-white font-semibold text-base">登录</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Register link */}
          <View className="flex-row justify-center mt-6">
            <Text className="text-slate-400">还没有账号？</Text>
            <Link href="/(auth)/register" asChild>
              <TouchableOpacity>
                <Text className="text-indigo-400 font-medium"> 立即注册</Text>
              </TouchableOpacity>
            </Link>
          </View>

          {/* Skip / Guest mode */}
          <TouchableOpacity
            onPress={async () => { await skipLogin(); router.replace('/(tabs)'); }}
            className="mt-5 items-center py-2"
          >
            <Text className="text-slate-500 text-sm">先跳过，以游客身份体验 →</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
