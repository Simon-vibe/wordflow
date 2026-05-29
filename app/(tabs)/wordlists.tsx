import { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSettingsStore } from '../../src/store/useSettingsStore';
import { useTaskStore } from '../../src/store/useTaskStore';
import type { Wordlist } from '../../src/types';

export default function WordlistsScreen() {
  const { settings, wordlists, fetchWordlists, activateWordlist } = useSettingsStore();
  const { resetTask } = useTaskStore();
  const [loading, setLoading] = useState(true);
  const [activating, setActivating] = useState<string | null>(null); // wl.id being activated
  const [confirmTarget, setConfirmTarget] = useState<Wordlist | null>(null); // pending confirm

  useEffect(() => {
    fetchWordlists().finally(() => setLoading(false));
  }, []);

  async function doActivate(wl: Wordlist) {
    setActivating(wl.id);
    setConfirmTarget(null);
    try {
      await activateWordlist(wl);
      await resetTask();
    } finally {
      setActivating(null);
    }
  }

  function handleActivate(wl: Wordlist) {
    if (wl.id === settings.active_wordlist_id) return;

    // Alert.alert doesn't work on Web — use platform-specific approach
    if (Platform.OS === 'web') {
      // Show inline confirmation card instead
      setConfirmTarget(wl);
    } else {
      // Native: use Alert
      const { Alert } = require('react-native');
      Alert.alert(
        '切换词库',
        `切换到「${wl.name}」后将开始学习新词库，已有学习记录不会丢失。`,
        [
          { text: '取消', style: 'cancel' },
          { text: '确认切换', onPress: () => doActivate(wl) },
        ],
      );
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-900">
      <View className="px-6 pt-6 pb-4">
        <Text className="text-2xl font-bold text-white">词库</Text>
        <Text className="text-slate-400 mt-1">选择你想学习的词库</Text>
      </View>

      {/* Inline confirmation banner (web only) */}
      {confirmTarget && (
        <View className="mx-6 mb-4 bg-indigo-900/60 border border-indigo-500 rounded-2xl p-4">
          <Text className="text-white font-semibold mb-1">切换词库？</Text>
          <Text className="text-slate-300 text-sm mb-4">
            切换到「{confirmTarget.name}」后将开始学习新词库，已有学习记录不会丢失。
          </Text>
          <View className="flex-row gap-3">
            <TouchableOpacity
              onPress={() => setConfirmTarget(null)}
              className="flex-1 bg-slate-700 rounded-xl py-2.5 items-center"
            >
              <Text className="text-slate-300 font-medium">取消</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => doActivate(confirmTarget)}
              className="flex-1 bg-indigo-600 rounded-xl py-2.5 items-center"
            >
              <Text className="text-white font-semibold">确认切换</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#6366f1" />
        </View>
      ) : (
        <ScrollView className="flex-1 px-6" contentContainerStyle={{ paddingBottom: 24, gap: 12 }}>
          {wordlists.map((wl) => {
            const isActive = wl.id === settings.active_wordlist_id;
            const isActivating = activating === wl.id;
            return (
              <View
                key={wl.id}
                className={`rounded-2xl p-5 border ${isActive ? 'bg-indigo-950 border-indigo-500' : 'bg-slate-800 border-slate-700'}`}
              >
                <View className="flex-row justify-between items-start mb-2">
                  <View className="flex-1 pr-2">
                    <Text className="text-white font-semibold text-base">{wl.name}</Text>
                    {wl.description ? (
                      <Text className="text-slate-400 text-sm mt-1">{wl.description}</Text>
                    ) : null}
                  </View>
                  <View className={`rounded-full px-2.5 py-1 ${wl.is_free ? 'bg-emerald-500/20' : 'bg-amber-500/20'}`}>
                    <Text className={`text-xs font-medium ${wl.is_free ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {wl.is_free ? '免费' : '付费'}
                    </Text>
                  </View>
                </View>

                <View className="flex-row items-center justify-between mt-3">
                  <Text className="text-slate-400 text-sm">{wl.word_count} 个词</Text>
                  {isActive ? (
                    <View className="bg-indigo-600 rounded-xl px-4 py-2">
                      <Text className="text-white text-sm font-medium">✓ 已激活</Text>
                    </View>
                  ) : (
                    <TouchableOpacity
                      onPress={() => handleActivate(wl)}
                      disabled={isActivating}
                      className="bg-slate-700 rounded-xl px-4 py-2 flex-row items-center gap-2"
                    >
                      {isActivating ? (
                        <ActivityIndicator size="small" color="#94a3b8" />
                      ) : null}
                      <Text className="text-slate-300 text-sm">
                        {isActivating ? '激活中...' : '激活'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })}

          {wordlists.length === 0 && (
            <View className="items-center py-12">
              <Text className="text-slate-400">暂无词库，请检查网络连接</Text>
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
