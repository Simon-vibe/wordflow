import { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Animated, {
  useSharedValue, useAnimatedStyle, withTiming,
  interpolate, withSpring, runOnJS,
} from 'react-native-reanimated';
import { useTaskStore } from '../../src/store/useTaskStore';
import { useProgressStore } from '../../src/store/useProgressStore';
import type { Rating, TaskWord } from '../../src/types';

const RATINGS: Array<{ key: Rating; label: string; color: string; dot: string }> = [
  { key: 'know', label: '认识', color: 'bg-emerald-600', dot: 'bg-emerald-400' },
  { key: 'blur', label: '模糊', color: 'bg-amber-600', dot: 'bg-amber-400' },
  { key: 'no', label: '不认识', color: 'bg-red-600', dot: 'bg-red-400' },
];

function Header({ done, total }: { done: number; total: number }) {
  return (
    <View className="flex-row items-center px-6 pt-4 pb-2 justify-between">
      <TouchableOpacity 
        onPress={() => {
          router.replace('/(tabs)');
        }}
        className="w-10 h-10 items-center justify-center rounded-full bg-slate-800 border border-slate-700/50 active:bg-slate-700"
      >
        <Text className="text-slate-400 text-lg font-bold">✕</Text>
      </TouchableOpacity>
      
      <View className="flex-1 flex-row items-center gap-3 ml-4">
        <View className="flex-1 h-2 bg-slate-800 rounded-full border border-slate-700/30 overflow-hidden">
          <Animated.View
            className="h-full bg-indigo-500 rounded-full"
            style={{ width: `${total > 0 ? (done / total) * 100 : 0}%` }}
          />
        </View>
        <Text className="text-slate-400 text-xs font-semibold">{done}/{total}</Text>
      </View>
    </View>
  );
}

export default function RecognizeScreen() {
  const { task, completeWord, advancePhase } = useTaskStore();
  const { rate } = useProgressStore();
  const [showBack, setShowBack] = useState(false);
  const [completedList, setCompletedList] = useState<Array<{ word: TaskWord; rating: Rating }>>([]);

  // Flip animation
  const flipAnim = useSharedValue(0);
  const frontStyle = useAnimatedStyle(() => ({
    opacity: interpolate(flipAnim.value, [0, 0.5, 1], [1, 0, 0]),
    transform: [{ rotateY: `${interpolate(flipAnim.value, [0, 1], [0, 180])}deg` }],
  }));
  const backStyle = useAnimatedStyle(() => ({
    opacity: interpolate(flipAnim.value, [0, 0.5, 1], [0, 0, 1]),
    transform: [{ rotateY: `${interpolate(flipAnim.value, [0, 1], [180, 360])}deg` }],
    position: 'absolute' as const,
    top: 0, left: 0, right: 0, bottom: 0,
  }));

  const ratingScale = useSharedValue(1);
  const ratingStyle = useAnimatedStyle(() => ({ transform: [{ scale: ratingScale.value }] }));

  if (!task || task.word_queue.length === 0) {
    // All done — show completion card
    return (
      <SafeAreaView className="flex-1 bg-slate-900">
        <Header done={task?.completed_word_ids.length ?? 0} total={task?.total_words ?? 0} />
        <View className="flex-1 px-6 items-center justify-center gap-6">
          <View className="bg-slate-800 border border-slate-700/80 rounded-3xl p-8 w-full items-center justify-center shadow-2xl">
            <Text className="text-5xl mb-4">🎉</Text>
            <Text className="text-white text-2xl font-bold text-center mb-2">全部单词看完了</Text>
            <Text className="text-slate-400 text-center mb-8 leading-6">接下来用填空题验证你真正会用这些词</Text>
            <TouchableOpacity
              onPress={() => { advancePhase('quiz'); router.replace('/learn/quiz'); }}
              className="bg-indigo-600 rounded-2xl py-4 w-full shadow-lg active:bg-indigo-700"
            >
              <Text className="text-white text-center font-semibold text-lg">开始闯关测试</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const currentWord = task.word_queue[0];
  const doneCount = task.completed_word_ids.length;
  const total = task.total_words;

  function handleFlip() {
    flipAnim.value = withTiming(1, { duration: 300 });
    setShowBack(true);
  }

  async function handleRate(rating: Rating) {
    ratingScale.value = withSpring(0.95, { duration: 100 }, () => {
      ratingScale.value = withSpring(1, { duration: 150 });
    });

    await rate(currentWord.word_id, rating);
    await completeWord(currentWord.word_id, rating);
    setCompletedList((prev) => [...prev, { word: currentWord, rating }]);

    flipAnim.value = 0;
    setShowBack(false);
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-900">
      <Header done={doneCount} total={total} />

      <ScrollView 
        className="flex-1" 
        contentContainerStyle={{ 
          paddingHorizontal: 24, 
          paddingBottom: 40,
          flexGrow: 1, 
          justifyContent: 'center' 
        }}
      >
        {/* Flip Card */}
        <View style={{ height: 320, marginBottom: 16 }}>
          {/* Front — not interactive once flipped */}
          <Animated.View
            style={[frontStyle, { height: 320 }]}
            pointerEvents={showBack ? 'none' : 'auto'}
          >
            <View className="flex-1 bg-slate-800 rounded-3xl p-8 items-center justify-center border border-slate-700/80 shadow-2xl">
              <Text className="text-indigo-400 text-sm font-semibold tracking-wider uppercase mb-2">{currentWord.word.pos}</Text>
              <Text className="text-white text-5xl font-extrabold mb-6 text-center tracking-tight">{currentWord.word.word}</Text>
              <Text className="text-slate-400 text-center text-sm mb-8 leading-6">你认识这个词吗？先想一想</Text>
              <TouchableOpacity
                onPress={handleFlip}
                className="bg-indigo-600 rounded-2xl px-10 py-3.5 shadow-lg active:bg-indigo-700"
              >
                <Text className="text-white font-bold text-base">查看释义</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>

          {/* Back — only interactive after flip */}
          <Animated.View
            style={backStyle}
            pointerEvents={showBack ? 'auto' : 'none'}
          >
            <View className="flex-1 bg-slate-800 rounded-3xl p-8 justify-center border border-slate-700/80 shadow-2xl">
              <Text className="text-emerald-400 text-xs font-semibold tracking-wider uppercase mb-1">{currentWord.word.pos}</Text>
              <Text className="text-white text-3xl font-extrabold mb-3">{currentWord.word.word}</Text>
              <View className="h-[1px] bg-slate-700/40 my-1" />
              <Text className="text-white text-2xl font-bold mt-2">{currentWord.word.definition}</Text>
              <Text className="text-slate-400 italic mt-4 text-sm leading-6">{currentWord.word.example}</Text>
            </View>
          </Animated.View>
        </View>

        {/* Rating buttons */}
        {showBack && (
          <Animated.View style={ratingStyle} className="flex-row gap-3 mb-6 mt-2">
            {RATINGS.map((r) => (
              <TouchableOpacity
                key={r.key}
                onPress={() => handleRate(r.key)}
                className={`flex-1 ${r.color} rounded-2xl py-4 items-center shadow-md active:opacity-90`}
              >
                <Text className="text-white font-bold text-base">{r.label}</Text>
              </TouchableOpacity>
            ))}
          </Animated.View>
        )}

        {/* Completed list */}
        {completedList.length > 0 && (
          <View className="gap-2 mt-4">
            <Text className="text-slate-500 text-xs mb-1 font-semibold">已完成</Text>
            {completedList.map(({ word, rating }, i) => {
              const r = RATINGS.find((x) => x.key === rating)!;
              return (
                <View key={i} className="flex-row items-center gap-3 py-2.5 border-b border-slate-800/80">
                  <View className={`w-2.5 h-2.5 rounded-full ${r.dot}`} />
                  <Text className="text-white font-semibold w-28">{word.word.word}</Text>
                  <Text className="text-slate-400 text-sm flex-1" numberOfLines={1}>{word.word.definition}</Text>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
