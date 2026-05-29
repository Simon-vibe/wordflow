import { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withSpring } from 'react-native-reanimated';
import { useTaskStore } from '../../src/store/useTaskStore';
import { aiApi } from '../../src/lib/api';
import { statsStorage } from '../../src/lib/storage';
import { today } from '../../src/lib/sm2';
import type { QuizQuestion, TaskWord } from '../../src/types';

/** Fisher-Yates shuffle — returns a new shuffled array */
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Build quiz from task words using example sentence as template
function buildLocalQuestion(tw: TaskWord, allWords: TaskWord[]): QuizQuestion {
  const { word, example } = tw.word;
  // Replace the target word in example with ___
  const re = new RegExp(`\\b${word}\\w*\\b`, 'i');
  const sentence = example.replace(re, '___') || `___ means "${tw.word.definition}"`;

  // Pick 3 distractors from other words in today's session (more realistic than hardcoded words)
  const distractorPool = allWords
    .filter((w) => w.word_id !== tw.word_id)
    .map((w) => w.word.word);

  // Fallback pool if not enough session words
  const fallback = ['achieve', 'allow', 'appear', 'become', 'build', 'carry', 'change'];
  const pool = distractorPool.length >= 3 ? distractorPool : [...distractorPool, ...fallback];

  // Pick 3 unique distractors
  const distractors = shuffle(pool).slice(0, 3);

  // Shuffle options so the correct answer isn't always first
  const options = shuffle([word, ...distractors]);

  return {
    sentence,
    answer: word,
    options,
    hint: tw.word.definition.slice(0, 10),
    word_id: tw.word_id,
  };
}

export default function QuizScreen() {
  const { task, advancePhase, updateQuizScore } = useTaskStore();
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);

  // Ref to guarantee the question list is initialized exactly ONCE
  // This prevents the task update (on selecting option) from re-triggering the useEffect and shuffling options!
  const hasInitialized = useRef(false);

  // Ref to track currentIdx in async closures (prevents stale closure of currentIdx = 0)
  const currentIdxRef = useRef(currentIdx);
  currentIdxRef.current = currentIdx;

  // Build all questions on mount
  useEffect(() => {
    if (!task || hasInitialized.current) return;
    hasInitialized.current = true;

    // completed_words holds the full TaskWord objects saved during recognize phase
    // Fall back to word_queue for the edge case where task is resumed mid-recognize
    const finalWords: TaskWord[] =
      (task.completed_words && task.completed_words.length > 0)
        ? task.completed_words
        : task.word_queue;

    if (finalWords.length === 0) {
      // No words available — skip straight to passage
      advancePhase('passage');
      router.replace('/learn/passage');
      return;
    }

    // 1. Build local questions immediately (no loading delay)
    const qs = finalWords.map((tw) => buildLocalQuestion(tw, finalWords));
    setQuestions(qs);
    setLoading(false);

    // 2. Enhance with AI questions asynchronously in the background (non-blocking)
    finalWords.forEach((tw, i) => {
      aiApi.generateQuestion(tw.word).then((res) => {
        if (res.ok) {
          setQuestions((prev) => {
            // Only update future questions (prevent morphing if user is already on or past this index)
            if (i <= currentIdxRef.current) {
              return prev;
            }
            const copy = [...prev];
            copy[i] = { ...res.data, word_id: tw.word_id };
            return copy;
          });
        }
      }).catch(() => {});
    });
  }, [task]);

  const current = questions[currentIdx];

  async function handleSelect(option: string) {
    if (selected !== null) return;
    setSelected(option);
    const correct = option === current.answer;
    setIsCorrect(correct);
    await updateQuizScore(correct);
    await statsStorage.recordQuizResult(today(), correct ? 1 : 0, 1);
  }

  function handleNext() {
    if (currentIdx + 1 >= questions.length) {
      advancePhase('passage');
      router.replace('/learn/passage');
      return;
    }
    setSelected(null);
    setIsCorrect(null);
    setCurrentIdx((i) => i + 1);
  }

  if (loading || questions.length === 0) {
    return (
      <SafeAreaView className="flex-1 bg-slate-900 items-center justify-center">
        <ActivityIndicator color="#6366f1" size="large" />
        <Text className="text-slate-400 mt-4 font-medium">准备测试题目中...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-900">
      {/* Header */}
      <View className="flex-row items-center px-6 pt-4 pb-2 justify-between">
        <TouchableOpacity 
          onPress={() => {
            router.replace('/(tabs)');
          }}
          className="w-10 h-10 items-center justify-center rounded-full bg-slate-800 border border-slate-700/50 active:bg-slate-750"
        >
          <Text className="text-slate-400 text-lg font-bold">✕</Text>
        </TouchableOpacity>
        
        <View className="flex-1 flex-row items-center gap-3 ml-4">
          <View className="flex-1 h-2 bg-slate-800 rounded-full border border-slate-700/30 overflow-hidden">
            <View
              className="h-full bg-indigo-500 rounded-full"
              style={{ width: `${((currentIdx + 1) / questions.length) * 100}%` }}
            />
          </View>
          <Text className="text-slate-400 text-xs font-semibold">{currentIdx + 1}/{questions.length}</Text>
        </View>
      </View>

      <ScrollView className="flex-1 px-6" contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Question card */}
        <View className="bg-slate-800 rounded-3xl p-6 mb-6 mt-2 border border-slate-700/80 shadow-2xl">
          <Text className="text-indigo-400 text-xs font-semibold uppercase mb-3 tracking-wider">{current.hint}</Text>
          <Text className="text-white text-lg leading-8 font-medium">
            {current.sentence.split('___').map((part, i, arr) => (
              <Text key={i}>
                {part}
                {i < arr.length - 1 && (
                  <Text className={`font-bold ${isCorrect === true ? 'text-emerald-400' : isCorrect === false ? 'text-red-400' : 'text-indigo-400'}`}>
                    {selected ?? '___'}
                  </Text>
                )}
              </Text>
            ))}
          </Text>
        </View>

        {/* Options */}
        <View className="gap-3 mb-6">
          {current.options.map((opt) => {
            let bg = 'bg-slate-800 border-slate-750';
            if (selected !== null) {
              if (opt === current.answer) bg = 'bg-emerald-950/60 border-emerald-500';
              else if (opt === selected && !isCorrect) bg = 'bg-red-950/60 border-red-500';
              else bg = 'bg-slate-800/40 border-slate-850 opacity-40';
            }
            return (
              <TouchableOpacity
                key={opt}
                onPress={() => handleSelect(opt)}
                disabled={selected !== null}
                className={`rounded-2xl px-5 py-4 border ${bg} shadow-sm`}
              >
                <Text className="text-white text-base font-semibold">{opt}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Feedback (Restored Inline inside ScrollView as requested) */}
        {selected !== null && (
          <View className="mt-2">
            <View className={`rounded-2xl px-5 py-4 mb-4 border ${
              isCorrect 
                ? 'bg-emerald-500/10 border-emerald-500/35' 
                : 'bg-red-500/10 border-red-500/35'
            }`}>
              <Text className={`${isCorrect ? 'text-emerald-400' : 'text-red-400'} font-bold text-base`}>
                {isCorrect ? '✓ 回答正确！' : `✗ 错误，正确答案是「${current.answer}」`}
              </Text>
            </View>
            <TouchableOpacity
              onPress={handleNext}
              className="bg-indigo-600 rounded-2xl py-4 items-center shadow-lg active:bg-indigo-700"
            >
              <Text className="text-white font-bold text-base">
                {currentIdx + 1 >= questions.length ? '👉 看看这些词在真实语境中如何使用 →' : '下一题 →'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
