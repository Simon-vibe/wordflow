import { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useSettingsStore } from '../../src/store/useSettingsStore';
import type { Wordlist } from '../../src/types';

const DAILY_OPTIONS = [5, 10, 20, 30, 50];
const STEPS = ['选择词库', '设定目标', '开始学习'];

export default function OnboardingScreen() {
  const [step, setStep] = useState(0);
  const [selectedWordlist, setSelectedWordlist] = useState<Wordlist | null>(null);
  const [dailyWords, setDailyWords] = useState(20);
  const [wordlists, setWordlists] = useState<Wordlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [activating, setActivating] = useState(false);

  const { fetchWordlists, activateWordlist, updateSettings } = useSettingsStore();

  useState(() => {
    fetchWordlists().then((wls) => {
      setWordlists(wls);
      const ogden = wls.find((w) => w.slug === 'ogden-850');
      if (ogden) setSelectedWordlist(ogden);
      setLoading(false);
    });
  });

  const progressWidth = ((step + 1) / STEPS.length) * 100;

  async function handleFinish() {
    if (!selectedWordlist) return;
    setActivating(true);
    await activateWordlist(selectedWordlist);
    await updateSettings({ daily_new_words: dailyWords });
    router.replace('/(tabs)');
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-900">
      {/* Step indicator */}
      <View className="px-6 pt-6 pb-4">
        <View className="flex-row justify-between mb-2">
          {STEPS.map((s, i) => (
            <Text key={i} className={`text-xs ${i === step ? 'text-indigo-400 font-medium' : 'text-slate-500'}`}>
              {i + 1}. {s}
            </Text>
          ))}
        </View>
        <View className="h-1 bg-slate-700 rounded-full">
          <View className="h-full bg-indigo-500 rounded-full" style={{ width: `${progressWidth}%` }} />
        </View>
      </View>

      {/* Step 1: Choose wordlist */}
      {step === 0 && (
        <ScrollView className="flex-1 px-6" contentContainerStyle={{ paddingBottom: 24 }}>
          <Text className="text-2xl font-bold text-white mb-2">选择你的词库</Text>
          <Text className="text-slate-400 mb-6">词库决定你学什么词，随时可以切换</Text>

          {loading ? (
            <View className="items-center py-16"><ActivityIndicator color="#6366f1" /></View>
          ) : (
            <View className="gap-3">
              {wordlists.map((wl) => (
                <TouchableOpacity
                  key={wl.id}
                  onPress={() => setSelectedWordlist(wl)}
                  className={`rounded-2xl p-5 border ${selectedWordlist?.id === wl.id ? 'bg-indigo-950 border-indigo-500' : 'bg-slate-800 border-slate-700'}`}
                >
                  <View className="flex-row justify-between items-start">
                    <Text className="text-white font-semibold flex-1 pr-2">{wl.name}</Text>
                    <View className={`rounded-full px-2 py-0.5 ${wl.is_free ? 'bg-emerald-500/20' : 'bg-amber-500/20'}`}>
                      <Text className={`text-xs ${wl.is_free ? 'text-emerald-400' : 'text-amber-400'}`}>
                        {wl.is_free ? '免费' : '付费'}
                      </Text>
                    </View>
                  </View>
                  {wl.description ? (
                    <Text className="text-slate-400 text-sm mt-1">{wl.description}</Text>
                  ) : null}
                  <Text className="text-slate-500 text-xs mt-2">{wl.word_count} 个词</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </ScrollView>
      )}

      {/* Step 2: Daily goal */}
      {step === 1 && (
        <View className="flex-1 px-6">
          <Text className="text-2xl font-bold text-white mb-2">每天学多少词？</Text>
          <Text className="text-slate-400 mb-8">默认 20 个，随时可以在设置里调整</Text>

          <View className="flex-row flex-wrap gap-3">
            {DAILY_OPTIONS.map((n) => (
              <TouchableOpacity
                key={n}
                onPress={() => setDailyWords(n)}
                className={`rounded-2xl px-6 py-5 border ${dailyWords === n ? 'bg-indigo-950 border-indigo-500' : 'bg-slate-800 border-slate-700'}`}
              >
                <Text className={`text-2xl font-bold ${dailyWords === n ? 'text-indigo-400' : 'text-white'}`}>{n}</Text>
                <Text className="text-slate-400 text-xs mt-1">个词/天</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View className="mt-8 bg-slate-800 rounded-2xl p-5">
            <Text className="text-slate-400 text-sm">
              每天 {dailyWords} 个词，约 {Math.max(3, dailyWords * 0.5)} 分钟
            </Text>
          </View>
        </View>
      )}

      {/* Step 3: How it works */}
      {step === 2 && (
        <View className="flex-1 px-6">
          <Text className="text-2xl font-bold text-white mb-2">WordFlow 怎么用？</Text>
          <Text className="text-slate-400 mb-6">每天完成一个完整学习单元</Text>

          <View className="gap-4">
            {[
              { icon: '👁️', title: '认识单词', desc: '看单词，想一想，查释义，给自己打分' },
              { icon: '✍️', title: '闯关填空', desc: '根据语境选出正确答案，验证你真的会用' },
              { icon: '📖', title: '通关短文', desc: 'AI 用你学的词写一段短文，点击词查看意思' },
            ].map((step) => (
              <View key={step.title} className="bg-slate-800 rounded-2xl p-5 flex-row gap-4 items-start">
                <Text className="text-3xl">{step.icon}</Text>
                <View className="flex-1">
                  <Text className="text-white font-semibold">{step.title}</Text>
                  <Text className="text-slate-400 text-sm mt-1">{step.desc}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Bottom nav */}
      <View className="px-6 pb-6 pt-4">
        <TouchableOpacity
          onPress={() => {
            if (step < 2) setStep(step + 1);
            else handleFinish();
          }}
          disabled={step === 0 && !selectedWordlist || activating}
          className="bg-indigo-600 rounded-2xl py-4 items-center"
          style={{ opacity: step === 0 && !selectedWordlist ? 0.5 : 1 }}
        >
          {activating ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text className="text-white font-semibold text-base">
              {step < 2 ? '下一步 →' : '开始学习 🚀'}
            </Text>
          )}
        </TouchableOpacity>

        {step > 0 && (
          <TouchableOpacity onPress={() => setStep(step - 1)} className="mt-3 items-center">
            <Text className="text-slate-400">← 返回</Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}
