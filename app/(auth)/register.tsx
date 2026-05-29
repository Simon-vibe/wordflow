import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { Link, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../src/store/useAuthStore';

export default function RegisterScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { register, skipLogin, isLoading, error, clearError } = useAuthStore();

  async function handleRegister() {
    if (!email.trim() || !password) return;
    if (password.length < 8) return;
    clearError();
    const ok = await register(email.trim(), password);
    if (ok) {
      router.replace('/onboarding');
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-900">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <View className="flex-1 px-6 justify-center">
          <View className="mb-12">
            <Text className="text-3xl font-bold text-white">创建账号</Text>
            <Text className="text-slate-400 mt-2">开始你的词汇学习之旅</Text>
          </View>

          {error ? (
            <View className="mb-4 bg-red-500/20 border border-red-500/40 rounded-xl px-4 py-3">
              <Text className="text-red-400 text-sm">{error}</Text>
            </View>
          ) : null}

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
              />
            </View>

            <View className="bg-slate-800 rounded-xl border border-slate-700 px-4 py-3">
              <Text className="text-slate-400 text-xs mb-1">密码（至少 8 位）</Text>
              <TextInput
                className="text-white text-base"
                placeholder="设置密码"
                placeholderTextColor="#64748b"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />
            </View>

            {password.length > 0 && password.length < 8 && (
              <Text className="text-amber-400 text-xs px-1">密码至少需要 8 位</Text>
            )}

            <TouchableOpacity
              onPress={handleRegister}
              disabled={isLoading || !email || password.length < 8}
              className="bg-indigo-600 rounded-xl py-4 items-center mt-2"
              style={{ opacity: isLoading || !email || password.length < 8 ? 0.6 : 1 }}
            >
              {isLoading ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text className="text-white font-semibold text-base">注册</Text>
              )}
            </TouchableOpacity>
          </View>

          <View className="flex-row justify-center mt-6">
            <Text className="text-slate-400">已有账号？</Text>
            <Link href="/(auth)/login" asChild>
              <TouchableOpacity>
                <Text className="text-indigo-400 font-medium"> 去登录</Text>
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
