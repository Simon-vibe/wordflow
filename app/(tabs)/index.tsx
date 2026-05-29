import { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useTaskStore } from '../../src/store/useTaskStore';
import { useProgressStore } from '../../src/store/useProgressStore';
import { useSettingsStore } from '../../src/store/useSettingsStore';
import { statsStorage } from '../../src/lib/storage';
import { getTaskStats, calculateStreak } from '../../src/lib/scheduler';
import { today } from '../../src/lib/sm2';
import { fullSync } from '../../src/lib/sync';
import { getCEFRLevelInfo } from '../../src/lib/cefr';
import type { TodayTask } from '../../src/types';

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return '早上好';
  if (h < 18) return '下午好';
  return '晚上好';
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <View className="flex-row bg-slate-800 rounded-2xl p-4 items-center">
      <View className="items-center flex-1">
        <Text className="text-2xl font-bold text-white">{value}</Text>
        <Text className="text-slate-400 text-xs mt-1">{label}</Text>
      </View>
    </View>
  );
}

export default function HomeScreen() {
  const { user } = useAuthStore();
  const { task, isLoading, loadOrGenerateTask, resetTask } = useTaskStore();
  const { progressMap, load: loadProgress } = useProgressStore();
  const { settings } = useSettingsStore();

  const [streak, setStreak] = useState(0);
  const [weeklyAccuracy, setWeeklyAccuracy] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const cardScale = useSharedValue(0.95);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: cardScale.value }] }));

  useEffect(() => {
    (async () => {
      await Promise.all([loadProgress(), loadOrGenerateTask()]);
      const [s, acc] = await Promise.all([calculateStreak(), statsStorage.getWeeklyAccuracy()]);
      setStreak(s);
      setWeeklyAccuracy(acc);
      cardScale.value = withSpring(1, { damping: 12, stiffness: 100 });

      // Trigger full sync on open
      fullSync().catch(() => {});
    })();
  }, []);

  const masteredCount = Object.values(progressMap).filter((p) => p.interval_days >= 21).length;
  const taskStats = task ? getTaskStats(task) : null;
  const allWords = task ? [...task.word_queue, ...task.completed_word_ids.map((id) => task.word_queue.find((w) => w.word_id === id)).filter(Boolean)] : [];

  const isCompleted = task ? task.word_queue.length === 0 && task.completed_word_ids.length > 0 : false;
  const isStarted = task ? task.completed_word_ids.length > 0 : false;

  const activeWordlistWords = settings.active_wordlist_slug
    ? Object.keys(progressMap).length
    : 0;

  const cefr = getCEFRLevelInfo(Object.keys(progressMap).length);

  function handleStart() {
    if (!task) return;
    router.push('/learn/recognize');
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-900">
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 24 }}>
        {/* Header */}
        <View className="px-6 pt-6 pb-4">
          <View className="flex-row justify-between items-center">
            <View className="flex-1">
              <Text className="text-slate-400 text-sm font-medium">
                {streak > 0 ? `🔥 连续 ${streak} 天` : '欢迎回来 👋'}
              </Text>
              <Text className="text-3xl font-extrabold text-white mt-1">{greeting()}</Text>
            </View>
            
            {/* CEFR Level Badge */}
            <View className={`px-3.5 py-2 rounded-2xl border ${cefr.current.bgColor} border-slate-700/50 flex-row items-center gap-2 shadow-sm`}>
              <Text className="text-xl">📊</Text>
              <View>
                <Text className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">英语级别</Text>
                <Text className={`text-xs font-extrabold ${cefr.current.color}`}>{cefr.current.level} · {cefr.current.name.split(' ')[0]}</Text>
              </View>
            </View>
          </View>
          {task && (
            <Text className="text-slate-400 mt-3 text-sm">
              今天有 <Text className="text-indigo-400 font-bold">{task.total_words}</Text> 个词等你去征服
            </Text>
          )}
        </View>

        {/* Stats */}
        <View className="flex-row gap-3 px-6 mb-5">
          <StatCard label="已掌握词" value={masteredCount} />
          <StatCard label="近7天正确率" value={`${Math.round(weeklyAccuracy * 100)}%`} />
          <StatCard label="今日任务" value={task?.total_words ?? 0} />
        </View>

        {/* Today Task Card */}
        <View className="px-6 mb-5">
          {isLoading ? (
            <View className="bg-slate-800 rounded-3xl p-6 items-center">
              <ActivityIndicator color="#6366f1" />
            </View>
          ) : !task ? (
            <View className="bg-slate-800 rounded-3xl p-6 items-center gap-2">
              <Text className="text-2xl">🎉</Text>
              <Text className="text-white font-semibold">请先选择一个词库</Text>
              <TouchableOpacity
                onPress={() => router.push('/(tabs)/wordlists')}
                className="bg-indigo-600 rounded-xl px-6 py-3 mt-2"
              >
                <Text className="text-white font-medium">去选词库</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <Animated.View style={animStyle} className="bg-slate-800 rounded-3xl p-6">
              {/* Task header */}
              <View className="flex-row justify-between items-start mb-4">
                <View>
                  <Text className="text-white font-bold text-lg">今日任务</Text>
                  {taskStats && (
                    <Text className="text-slate-400 text-sm mt-0.5">
                      {taskStats.onlyReview
                        ? '今天复习任务较多，新词明天继续'
                        : `${taskStats.newCount} 个新词 · ${taskStats.reviewCount} 个复习 · 约 ${taskStats.estimatedMinutes} 分钟`}
                    </Text>
                  )}
                </View>
                {isStarted && !isCompleted && (
                  <Text className="text-indigo-400 text-sm">
                    {task.completed_word_ids.length}/{task.total_words}
                  </Text>
                )}
              </View>

              {/* Progress bar */}
              {isStarted && (
                <View className="h-1.5 bg-slate-700 rounded-full mb-4">
                  <View
                    className="h-full bg-indigo-500 rounded-full"
                    style={{ width: `${(task.completed_word_ids.length / task.total_words) * 100}%` }}
                  />
                </View>
              )}

              {/* Word preview (first 5) */}
              <View className="gap-2 mb-5">
                {task.word_queue.slice(0, 5).map((w, index) => (
                  <View key={`${w.word_id}-${index}`} className="flex-row items-center gap-3">
                    <View className={`rounded-full px-2 py-0.5 ${w.type === 'new' ? 'bg-indigo-500/30' : 'bg-amber-500/30'}`}>
                      <Text className={`text-xs ${w.type === 'new' ? 'text-indigo-300' : 'text-amber-300'}`}>
                        {w.type === 'new' ? '新词' : '复习'}
                      </Text>
                    </View>
                    <Text className="text-white font-medium">{w.word.word}</Text>
                    <Text className="text-slate-400 text-sm flex-1" numberOfLines={1}>{w.word.definition}</Text>
                  </View>
                ))}
                {task.word_queue.length > 5 && (
                  <Text className="text-slate-500 text-sm">+{task.word_queue.length - 5} 个词...</Text>
                )}
              </View>

              {/* Action button */}
              {isCompleted ? (
                <View className="gap-3">
                  <View className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl py-3 items-center">
                    <Text className="text-emerald-400 font-semibold">今日已完成 🎉</Text>
                    <Text className="text-slate-500 text-xs mt-0.5">明天继续保持！</Text>
                  </View>
                  <TouchableOpacity
                    onPress={async () => {
                      await resetTask();
                    }}
                    className="bg-slate-700 rounded-2xl py-3 items-center"
                  >
                    <Text className="text-slate-300 font-medium">🔁 加练更多单词</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  onPress={handleStart}
                  className="bg-indigo-600 rounded-2xl py-4 items-center"
                >
                  <Text className="text-white font-semibold text-base">
                    {isStarted ? '继续今日任务' : '开始今日任务'}
                  </Text>
                </TouchableOpacity>
              )}
            </Animated.View>
          )}
        </View>

        {/* Wordlist progress bar */}
        {settings.active_wordlist_slug && (
          <View className="px-6">
            <View className="bg-slate-800 rounded-2xl p-4">
              <Text className="text-slate-400 text-xs mb-2">当前词库</Text>
              <Text className="text-white font-medium mb-3">
                {settings.active_wordlist_slug === 'ogden-850' ? "Ogden's Basic English 850" : settings.active_wordlist_slug}
              </Text>
              <View className="flex-row justify-between mb-1.5">
                <Text className="text-slate-400 text-xs">已学 {activeWordlistWords} 词</Text>
              </View>
              <View className="h-1.5 bg-slate-700 rounded-full">
                <View
                  className="h-full bg-emerald-500 rounded-full"
                  style={{ width: `${Math.min(100, (activeWordlistWords / 850) * 100)}%` }}
                />
              </View>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
