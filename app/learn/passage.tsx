import { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTaskStore } from '../../src/store/useTaskStore';
import { aiApi } from '../../src/lib/api';
import { isOnline } from '../../src/lib/sync';
import type { AIPassage, TaskWord } from '../../src/types';

function HighlightText({
  passage,
  highlights,
  wordMap,
}: {
  passage: string;
  highlights: string[];
  wordMap: Record<string, string>;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);

  // Split passage into tokens, highlighting matched words
  const tokens: Array<{ text: string; isHighlight: boolean; definition?: string }> = [];
  const words = passage.split(/(\s+)/);

  for (const token of words) {
    const clean = token.replace(/[.,!?;:'"]/g, '').toLowerCase();
    const match = highlights.find((h) => h.toLowerCase() === clean);
    if (match && wordMap[match.toLowerCase()]) {
      tokens.push({ text: token, isHighlight: true, definition: wordMap[match.toLowerCase()] });
    } else {
      tokens.push({ text: token, isHighlight: false });
    }
  }

  return (
    <Text className="text-white text-base leading-8">
      {tokens.map((t, i) => {
        if (!t.isHighlight) return <Text key={i}>{t.text}</Text>;
        const isOpen = expanded === `${i}`;
        return (
          <Text key={i}>
            <Text
              onPress={() => setExpanded(isOpen ? null : `${i}`)}
              className="text-emerald-400 underline"
            >
              {t.text}
            </Text>
            {isOpen && (
              <Text className="text-emerald-300 text-xs"> ({t.definition})</Text>
            )}
          </Text>
        );
      })}
    </Text>
  );
}

export default function PassageScreen() {
  const { task, advancePhase } = useTaskStore();
  const [passage, setPassage] = useState<AIPassage | null>(null);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [apiFailed, setApiFailed] = useState(false);

  // Use completed_words (saved during recognize phase) for the passage
  // Fall back to word_queue if available (e.g. task resumed mid-recognize)
  const sessionWords: TaskWord[] = task
    ? (task.completed_words?.length ? task.completed_words : task.word_queue)
    : [];

  const wordMap: Record<string, string> = {};
  for (const tw of sessionWords) {
    wordMap[tw.word.word.toLowerCase()] = tw.word.definition;
  }

  useEffect(() => {
    if (sessionWords.length === 0) {
      setLoading(false);
      setApiFailed(true);
      return;
    }

    (async () => {
      const online = await isOnline();
      if (!online) {
        setOffline(true);
        setLoading(false);
        return;
      }

      const wordsPayload = sessionWords.slice(0, 10).map((tw) => ({
        word: tw.word.word,
        pos: tw.word.pos,
        definition: tw.word.definition,
      }));

      const res = await aiApi.generatePassage(wordsPayload);
      if (res.ok) {
        setPassage(res.data);
      } else {
        setApiFailed(true);
      }
      setLoading(false);
    })();
  }, []);

  function handleFinish() {
    advancePhase('result');
    router.replace('/learn/result');
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-900">
      <View className="px-6 pt-6 pb-4">
        <Text className="text-2xl font-bold text-white">通关短文</Text>
        <Text className="text-slate-400 text-sm mt-1">这段短文只用了你今天学的词。点击绿色词查看中文意思。</Text>
      </View>

      <ScrollView className="flex-1 px-6" contentContainerStyle={{ paddingBottom: 32 }}>
        {loading ? (
          <View className="items-center py-16 gap-4">
            <ActivityIndicator color="#6366f1" size="large" />
            <Text className="text-slate-400">正在为你定制今日单词的真实应用场景...</Text>
          </View>
        ) : (offline || apiFailed) ? (
          <View className="bg-slate-800 rounded-3xl p-6 mb-6 gap-4">
            <Text className="text-amber-400 font-semibold">
              {offline ? '📵 当前无网络连接' : '📝 今日复习词单'}
            </Text>
            <Text className="text-slate-300 leading-6">
              {offline
                ? '短文暂时无法生成。以下是今天学的词——你已经完成了填空测试，做得很好！'
                : 'AI 短文生成失败。以下是今天学的词——你已经完成了填空测试，做得很好！'}
            </Text>
            <View className="gap-3 mt-2">
              {sessionWords.slice(0, 10).map((tw) => (
                <View key={tw.word_id} className="flex-row items-start gap-3">
                  <Text className="text-emerald-400 font-semibold w-24">{tw.word.word}</Text>
                  <Text className="text-slate-400 flex-1 text-sm">{tw.word.definition}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : passage ? (
          <>
            <View className="bg-slate-800 rounded-3xl p-6 mb-5 border border-slate-700">
              <HighlightText
                passage={passage.passage}
                highlights={passage.highlights}
                wordMap={wordMap}
              />
            </View>

            <View className="flex-row gap-3 items-start mb-6">
              <Text className="text-lg">📖</Text>
              <Text className="text-slate-400 text-sm leading-6 flex-1">
                短文里的 {passage.highlights.length} 个词你全都学过——能看懂这段话，说明你已经会用它们了
              </Text>
            </View>
          </>
        ) : null}

        <TouchableOpacity
          onPress={handleFinish}
          className="bg-indigo-600 rounded-2xl py-4 items-center"
        >
          <Text className="text-white font-semibold text-base">完成今日课程 🎉</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
