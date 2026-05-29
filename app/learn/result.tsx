import { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Animated, {
  useSharedValue, useAnimatedStyle, withSpring, withDelay, withTiming,
} from 'react-native-reanimated';
import { useTaskStore } from '../../src/store/useTaskStore';
import { useProgressStore } from '../../src/store/useProgressStore';
import { uploadPending } from '../../src/lib/sync';
import { getCEFRLevelInfo } from '../../src/lib/cefr';
import type { Rating, TaskWord } from '../../src/types';

const RATING_CONFIG: Record<Rating, { dot: string; label: string; bg: string }> = {
  know:  { dot: 'bg-emerald-400', label: '认识',   bg: 'bg-emerald-500/10' },
  blur:  { dot: 'bg-amber-400',   label: '模糊',   bg: 'bg-amber-500/10' },
  no:    { dot: 'bg-red-400',     label: '不认识', bg: 'bg-red-500/10' },
};

function StatCard({ label, value, delay = 0 }: { label: string; value: string | number; delay?: number }) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(20);
  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  useEffect(() => {
    opacity.value = withDelay(delay, withTiming(1, { duration: 400 }));
    translateY.value = withDelay(delay, withSpring(0, { damping: 14 }));
  }, []);

  return (
    <Animated.View style={[{ flex: 1 }, style]}>
      <View className="bg-slate-800/80 rounded-2xl p-4 items-center border border-slate-700/50">
        <Text className="text-2xl font-bold text-white">{value}</Text>
        <Text className="text-slate-400 text-xs mt-1 text-center">{label}</Text>
      </View>
    </Animated.View>
  );
}

export default function ResultScreen() {
  const { task, loadOrGenerateTask } = useTaskStore();
  const { progressMap, load: loadProgress } = useProgressStore();

  const trophyScale = useSharedValue(0);
  const trophyStyle = useAnimatedStyle(() => ({ transform: [{ scale: trophyScale.value }] }));

  useEffect(() => {
    // Ensure task is loaded
    if (!task) loadOrGenerateTask();
    loadProgress();

    trophyScale.value = withSpring(1, { damping: 6, stiffness: 100, mass: 0.8 });
    uploadPending().catch(() => {});
  }, []);

  // Use completed_words (full data) for the word summary
  const completedWords: TaskWord[] = task?.completed_words?.length
    ? task.completed_words
    : (task?.word_queue ?? []);

  const ratings = task?.ratings ?? {};
  const quiz_score = task?.quiz_score ?? { correct: 0, total: 0 };
  const accuracy = quiz_score.total > 0 ? quiz_score.correct / quiz_score.total : 0;
  const success = accuracy >= 0.6 || quiz_score.total === 0;

  const knowCount = completedWords.filter((tw) => ratings[tw.word_id] === 'know').length;
  const blurCount = completedWords.filter((tw) => ratings[tw.word_id] === 'blur').length;
  const noCount = completedWords.filter((tw) => ratings[tw.word_id] === 'no').length;
  const newCount = completedWords.filter((tw) => tw.type === 'new').length;

  // Calculate CEFR values
  const currentTotal = Object.keys(progressMap).length;
  const previousTotal = Math.max(0, currentTotal - newCount);

  const prevCefr = getCEFRLevelInfo(previousTotal);
  const currCefr = getCEFRLevelInfo(currentTotal);

  // States and Shared Values for Level Up Animation
  const [displayedWordCount, setDisplayedWordCount] = useState(previousTotal);
  const progressVal = useSharedValue(prevCefr.percent);

  useEffect(() => {
    if (currentTotal > 0) {
      setDisplayedWordCount(previousTotal);
      
      const duration = 1200; // 1.2s count-up duration
      const steps = Math.min(currentTotal - previousTotal, 60);
      if (steps > 0) {
        const increment = (currentTotal - previousTotal) / steps;
        const stepDuration = duration / steps;
        
        let currentStep = 0;
        const timer = setInterval(() => {
          currentStep++;
          if (currentStep >= steps) {
            setDisplayedWordCount(currentTotal);
            clearInterval(timer);
          } else {
            setDisplayedWordCount(Math.floor(previousTotal + increment * currentStep));
          }
        }, stepDuration);

        // Animate the progress bar width with a gorgeous delayed spring
        progressVal.value = withDelay(400, withSpring(currCefr.percent, { damping: 15, stiffness: 60 }));

        return () => clearInterval(timer);
      } else {
        setDisplayedWordCount(currentTotal);
        progressVal.value = currCefr.percent;
      }
    }
  }, [currentTotal, previousTotal]);

  const progressBarStyle = useAnimatedStyle(() => ({
    width: `${progressVal.value}%`,
  }));

  return (
    <SafeAreaView className="flex-1 bg-slate-900">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 40, paddingTop: 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero trophy */}
        <View className="items-center mb-10">
          <Animated.View style={trophyStyle}>
            {/* Glow ring */}
            <View className={`w-28 h-28 rounded-full items-center justify-center ${success ? 'bg-emerald-500/20' : 'bg-indigo-500/20'}`}>
              <View className={`w-20 h-20 rounded-full items-center justify-center ${success ? 'bg-emerald-500/30' : 'bg-indigo-500/30'}`}>
                <Text className="text-5xl">{success ? '🏆' : '💪'}</Text>
              </View>
            </View>
          </Animated.View>

          <Text className="text-3xl font-bold text-white mt-5">
            {success ? '今日闯关成功！' : '继续加油！'}
          </Text>
          <Text className="text-slate-400 mt-2 text-center leading-6">
            {quiz_score.total > 0
              ? `填空正确率 ${Math.round(accuracy * 100)}%，答对 ${quiz_score.correct}/${quiz_score.total} 题`
              : `完成了今天的 ${completedWords.length} 个单词`}
          </Text>
        </View>

        {/* Stats row */}
        <View className="flex-row gap-3 mb-6">
          <StatCard label="今日新词" value={newCount} delay={100} />
          <StatCard label="总完成词" value={completedWords.length} delay={200} />
          <StatCard label="填空正确率" value={`${Math.round(accuracy * 100)}%`} delay={300} />
        </View>

        {/* CEFR Level Up Card */}
        {currentTotal > 0 && (
          <View className="bg-slate-800/60 rounded-3xl p-6 mb-6 border border-slate-700/40 shadow-xl">
            <View className="flex-row justify-between items-center mb-4">
              <View>
                <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">英语词汇量等级提升</Text>
                <View className="flex-row items-baseline gap-2 mt-1">
                  <Text className={`text-3xl font-extrabold ${currCefr.current.color}`}>{currCefr.current.level}</Text>
                  <Text className="text-white font-semibold text-xs">{currCefr.current.name.split(' ')[1] || currCefr.current.name}</Text>
                </View>
              </View>
              <View className="items-end">
                <Text className="text-slate-400 text-xs">当前词汇量</Text>
                <Text className="text-white text-2xl font-bold mt-1">{displayedWordCount} <Text className="text-slate-400 text-sm font-normal">词</Text></Text>
              </View>
            </View>

            {/* Progress bar container */}
            <View className="h-3.5 bg-slate-900 rounded-full border border-slate-800/50 overflow-hidden mb-4 justify-center">
              <Animated.View
                style={progressBarStyle}
                className={`h-full ${currCefr.current.progressColor} rounded-full`}
              />
            </View>

            {/* Next Level Info */}
            {currCefr.next ? (
              <View className="flex-row justify-between items-center">
                <Text className="text-slate-400 text-xs leading-5">
                  🎉 今天积累了 <Text className="text-emerald-400 font-bold">+{newCount}</Text> 词！距离下一级别 <Text className={`font-bold ${currCefr.next.color}`}>{currCefr.next.level} ({currCefr.next.name.split(' ')[0]})</Text> 还差 <Text className="text-indigo-400 font-extrabold">{currCefr.remaining}</Text> 词
                </Text>
              </View>
            ) : (
              <Text className="text-slate-400 text-xs">你已达到英语最高级别 {currCefr.current.level} ({currCefr.current.name})！</Text>
            )}
          </View>
        )}

        {/* Rating breakdown */}
        {completedWords.length > 0 && (
          <View className="bg-slate-800/60 rounded-2xl p-4 mb-6 border border-slate-700/40">
            <Text className="text-slate-400 text-xs mb-3 uppercase tracking-wider">掌握情况</Text>
            <View className="flex-row gap-2">
              {([
                { key: 'know' as Rating, count: knowCount },
                { key: 'blur' as Rating, count: blurCount },
                { key: 'no'   as Rating, count: noCount },
              ]).map(({ key, count }) => (
                <View key={key} className={`flex-1 rounded-xl py-3 items-center ${RATING_CONFIG[key].bg} border border-slate-700/30`}>
                  <View className={`w-2 h-2 rounded-full ${RATING_CONFIG[key].dot} mb-1.5`} />
                  <Text className="text-white font-bold text-lg">{count}</Text>
                  <Text className="text-slate-400 text-xs">{RATING_CONFIG[key].label}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Word list */}
        {completedWords.length > 0 && (
          <View className="bg-slate-800/60 rounded-2xl p-5 mb-8 border border-slate-700/40">
            <Text className="text-slate-400 text-xs mb-4 uppercase tracking-wider">今日词单</Text>
            <View className="gap-3">
              {completedWords.map((tw) => {
                const rating = ratings[tw.word_id] as Rating | undefined;
                const cfg = rating ? RATING_CONFIG[rating] : null;
                return (
                  <View key={tw.word_id} className="flex-row items-center gap-3">
                    <View className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${cfg?.dot ?? 'bg-slate-500'}`} />
                    <Text className="text-white font-semibold" style={{ width: 96 }}>{tw.word.word}</Text>
                    <Text className="text-slate-400 text-sm flex-1" numberOfLines={1}>{tw.word.definition}</Text>
                    {tw.type === 'new' && (
                      <View className="bg-indigo-500/20 rounded px-1.5 py-0.5">
                        <Text className="text-indigo-300 text-xs">新</Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* CTA */}
        <TouchableOpacity
          onPress={() => router.replace('/(tabs)')}
          className="bg-indigo-600 rounded-2xl py-4 items-center"
          style={{ shadowColor: '#6366f1', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 12 }}
        >
          <Text className="text-white font-bold text-base">🏠 返回首页</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
