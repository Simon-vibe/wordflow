import { View, Text, TouchableOpacity, ScrollView, Alert, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useSettingsStore } from '../../src/store/useSettingsStore';

const DAILY_OPTIONS = [5, 10, 20, 30, 50];

export default function SettingsScreen() {
  const { user, isGuest, logout } = useAuthStore();
  const { settings, updateSettings } = useSettingsStore();

  function handleLogout() {
    if (Platform.OS === 'web') {
      // Alert.alert is a no-op on web — use native browser confirm dialog
      if (window.confirm('确定要退出登录吗？本地学习数据会保留。')) {
        logout().then(() => router.replace('/(auth)/login'));
      }
      return;
    }
    Alert.alert('退出登录', '确定要退出登录吗？本地学习数据会保留。', [
      { text: '取消', style: 'cancel' },
      {
        text: '退出',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/(auth)/login');
        },
      },
    ]);
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-900">
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 24 }}>
        <View className="px-6 pt-6 pb-4">
          <Text className="text-2xl font-bold text-white">设置</Text>
        </View>

        {/* Guest mode cloud sync banner */}
        {isGuest && (
          <View className="px-6 mb-5">
            <View className="bg-indigo-500/10 border border-indigo-500/30 rounded-2xl p-5">
              <Text className="text-indigo-300 font-bold text-base mb-1">☁️ 开启云端同步</Text>
              <Text className="text-slate-400 text-sm leading-5 mb-4">
                你当前以游客身份使用。注册账号后，学习数据将自动云端备份，并可在多设备间同步。
              </Text>
              <View className="flex-row gap-3">
                <TouchableOpacity
                  onPress={() => router.push('/(auth)/register')}
                  className="flex-1 bg-indigo-600 rounded-xl py-3 items-center"
                >
                  <Text className="text-white font-semibold text-sm">立即注册</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => router.push('/(auth)/login')}
                  className="flex-1 bg-slate-700 rounded-xl py-3 items-center"
                >
                  <Text className="text-slate-300 font-semibold text-sm">已有账号登录</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* Daily mode */}
        <View className="px-6 mb-5">
          <Text className="text-slate-400 text-xs uppercase tracking-wider mb-3">每日学习模式</Text>
          <View className="bg-slate-800 rounded-2xl overflow-hidden">
            {[
              { key: 'dynamic', label: '动态模式', desc: '根据正确率自动调整新词数量' },
              { key: 'fixed', label: '固定模式', desc: '每天固定新词数量' },
            ].map((opt, i) => (
              <TouchableOpacity
                key={opt.key}
                onPress={() => updateSettings({ daily_mode: opt.key as 'dynamic' | 'fixed' })}
                className={`px-5 py-4 flex-row justify-between items-center ${i > 0 ? 'border-t border-slate-700' : ''}`}
              >
                <View>
                  <Text className="text-white font-medium">{opt.label}</Text>
                  <Text className="text-slate-400 text-xs mt-0.5">{opt.desc}</Text>
                </View>
                {settings.daily_mode === opt.key && (
                  <Text className="text-indigo-400">✓</Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Daily word count (only for fixed mode) */}
        {settings.daily_mode === 'fixed' && (
          <View className="px-6 mb-5">
            <Text className="text-slate-400 text-xs uppercase tracking-wider mb-3">每日新词数量</Text>
            <View className="flex-row gap-2">
              {DAILY_OPTIONS.map((n) => (
                <TouchableOpacity
                  key={n}
                  onPress={() => updateSettings({ daily_new_words: n })}
                  className={`flex-1 rounded-xl py-3 items-center ${settings.daily_new_words === n ? 'bg-indigo-600' : 'bg-slate-800'}`}
                >
                  <Text className={settings.daily_new_words === n ? 'text-white font-semibold' : 'text-slate-400'}>
                    {n}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Account (only for logged-in users) */}
        {user && (
          <View className="px-6 mb-5">
            <Text className="text-slate-400 text-xs uppercase tracking-wider mb-3">账号</Text>
            <View className="bg-slate-800 rounded-2xl overflow-hidden">
              <View className="px-5 py-4 border-b border-slate-700">
                <Text className="text-slate-400 text-xs mb-1">当前登录邮箱</Text>
                <Text className="text-white">{user?.email}</Text>
              </View>
              <TouchableOpacity
                onPress={handleLogout}
                className="px-5 py-4"
              >
                <Text className="text-red-400 font-medium">退出登录</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* About */}
        <View className="px-6">
          <Text className="text-slate-400 text-xs uppercase tracking-wider mb-3">关于</Text>
          <View className="bg-slate-800 rounded-2xl px-5 py-4">
            <View className="flex-row justify-between">
              <Text className="text-slate-400">版本</Text>
              <Text className="text-white">1.0.0</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
