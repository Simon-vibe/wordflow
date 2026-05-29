import { useEffect, useState } from 'react';
import { View, Text, ScrollView, Dimensions, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withDelay,
} from 'react-native-reanimated';
import { useProgressStore } from '../../src/store/useProgressStore';
import { statsStorage } from '../../src/lib/storage';
import { useSettingsStore } from '../../src/store/useSettingsStore';
import { calculateStreak } from '../../src/lib/scheduler';
import { getCEFRLevelInfo, CEFR_LEVELS } from '../../src/lib/cefr';
import type { DailyStats } from '../../src/types';

const { width } = Dimensions.get('window');
const CHART_WIDTH = width - 48 - 40; // padding + inner padding

function ProgressBar({ percent }: { percent: number }) {
  const widthVal = useSharedValue(0);
  const animStyle = useAnimatedStyle(() => ({
    width: `${widthVal.value}%`,
  }));

  useEffect(() => {
    widthVal.value = withDelay(200, withSpring(percent, { damping: 15, stiffness: 60 }));
  }, [percent]);

  return (
    <View className="h-2.5 bg-[#0B0F19] rounded-full overflow-hidden border border-[#223150]/30 justify-center">
      <Animated.View style={[animStyle]} className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-full" />
    </View>
  );
}

function CEFRRoadmap({ wordCount }: { wordCount: number }) {
  const currentCefr = getCEFRLevelInfo(wordCount);
  const currentLevelIdx = CEFR_LEVELS.findIndex((lvl) => lvl.level === currentCefr.current.level);

  return (
    <View className="bg-[#131C2E] rounded-3xl p-6 border border-[#223150]/40 mb-6 shadow-xl">
      <Text className="text-[#64748B] text-[10px] font-bold tracking-widest uppercase mb-5">CEFR 词汇等级路线图</Text>
      
      {/* Horizontal Timeline Path */}
      <View className="relative mb-6 py-2">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 12, alignItems: 'center' }}
        >
          {/* Background Connecting Line */}
          <View className="absolute left-8 right-8 top-[22px] h-[2px] bg-[#223150]/50 -z-10" style={{ width: 560 }} />
          {/* Active Progress Connecting Line */}
          <View 
            className="absolute left-8 h-[2px] bg-indigo-500 -z-10" 
            style={{ 
              top: 22, 
              width: currentLevelIdx > 0 ? (currentLevelIdx / (CEFR_LEVELS.length - 1)) * 560 : 0 
            }} 
          />

          <View className="flex-row items-center gap-10">
            {CEFR_LEVELS.map((lvl, index) => {
              const isUnlocked = index < currentLevelIdx;
              const isCurrent = index === currentLevelIdx;
              const isLocked = index > currentLevelIdx;

              return (
                <View key={lvl.level} className="items-center w-16">
                  {/* Node Circle */}
                  <View 
                    className={`w-11 h-11 rounded-full items-center justify-center border
                      ${isUnlocked ? 'bg-emerald-500/10 border-emerald-500/40 shadow-sm shadow-emerald-500/10' : ''}
                      ${isCurrent ? 'bg-gradient-to-br from-indigo-500 to-purple-600 border-indigo-400 shadow-md shadow-indigo-500/40' : ''}
                      ${isLocked ? 'bg-[#0B0F19]/60 border-[#223150]/40' : ''}
                    `}
                  >
                    {isUnlocked ? (
                      <Text className="text-emerald-400 font-extrabold text-sm">✓</Text>
                    ) : isCurrent ? (
                      <Text className="text-white font-extrabold text-xs">{lvl.level}</Text>
                    ) : (
                      <Text className="text-slate-650 text-xs">🔒</Text>
                    )}
                  </View>
                  {/* Label */}
                  <Text className={`text-[10px] mt-2.5 font-bold text-center ${isCurrent ? 'text-indigo-400 font-black' : 'text-[#64748B]'}`}>
                    {lvl.level}
                  </Text>
                  <Text className={`text-[9px] mt-0.5 text-center ${isCurrent ? 'text-white font-medium' : 'text-slate-500'}`}>
                    {lvl.name.split(' ')[0]}
                  </Text>
                </View>
              );
            })}
          </View>
        </ScrollView>
      </View>

      {/* Description & Level Info */}
      <View className="bg-[#0B0F19]/40 rounded-2xl p-5 border border-[#223150]/30">
        <View className="flex-row justify-between items-baseline mb-2">
          <Text className="text-[#64748B] text-[10px] font-bold uppercase tracking-wider">当前英语能力级别</Text>
          <Text className={`text-xl font-extrabold ${currentCefr.current.color}`}>{currentCefr.current.level}</Text>
        </View>
        <Text className="text-white font-bold text-sm mb-3">
          {currentCefr.current.name}
        </Text>
        <Text className="text-[#94A3B8] text-xs leading-5 mb-4">
          {currentCefr.current.description}
        </Text>

        {/* Next level progress bar */}
        {currentCefr.next ? (
          <View>
            <View className="flex-row justify-between text-xs text-slate-500 mb-2">
              <Text className="text-[#94A3B8]">词汇量积累进度: <Text className="text-white font-bold">{wordCount} 词</Text></Text>
              <Text className="text-indigo-400 font-semibold">下一级 {currentCefr.next.level} ({currentCefr.next.min}词)</Text>
            </View>
            <ProgressBar percent={currentCefr.percent} />
            <Text className="text-[#94A3B8] text-xs mt-3 leading-5">
              🎉 距离下一等级还差 <Text className="text-amber-400 font-extrabold">{currentCefr.remaining}</Text> 个单词，继续冲锋！
            </Text>
          </View>
        ) : (
          <Text className="text-amber-400 text-xs font-semibold">🏆 恭喜！你已达到英语最高词汇级别 C2 (精通)！</Text>
        )}
      </View>
    </View>
  );
}

function WeeklyStreakCalendar({ stats, streak }: { stats: DailyStats; streak: number }) {
  const getWeekDates = () => {
    const current = new Date();
    const day = current.getDay();
    const distanceToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(current);
    monday.setDate(current.getDate() + distanceToMonday);
    
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return d;
    });
  };

  const weekDates = getWeekDates();
  const weekDayLabels = ['一', '二', '三', '四', '五', '六', '日'];
  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <View className="bg-[#131C2E] rounded-3xl p-6 border border-[#223150]/40 mb-6 shadow-xl">
      {/* Header section with streak count */}
      <View className="flex-row justify-between items-center mb-6">
        <View>
          <Text className="text-[#64748B] text-[10px] font-bold tracking-widest uppercase">本周学习热度</Text>
          <Text className="text-white font-extrabold text-lg mt-1">
            {streak > 0 ? `🔥 连续打卡 ${streak} 天！` : '开始今日学习，点亮火苗吧'}
          </Text>
        </View>
        <View className="bg-amber-500/10 border border-amber-500/30 rounded-full px-3 py-1 flex-row items-center">
          <Text className="text-amber-400 font-bold text-xs">🔥 连击中</Text>
        </View>
      </View>

      {/* 7 Days Row */}
      <View className="flex-row gap-2">
        {weekDates.map((date, i) => {
          const dateStr = date.toISOString().slice(0, 10);
          const hasStudied = stats[dateStr] && stats[dateStr].total > 0;
          const isToday = dateStr === todayStr;
          const isFuture = date > new Date();

          return (
            <View key={i} className="flex-1 bg-[#0B0F19]/40 border border-[#223150]/30 rounded-2xl py-3 px-1 items-center justify-between">
              <Text className="text-[#64748B] text-[10px] font-semibold mb-3">{weekDayLabels[i]}</Text>
              
              <View 
                className={`w-9 h-9 rounded-full items-center justify-center border 
                  ${hasStudied ? 'bg-amber-500/10 border-amber-500/40 shadow-sm shadow-amber-500/10' : ''}
                  ${isToday && !hasStudied ? 'bg-indigo-500/5 border-dashed border-indigo-500/40 animate-pulse' : ''}
                  ${!hasStudied && !isToday && !isFuture ? 'bg-[#0B0F19]/20 border-transparent' : ''}
                  ${isFuture ? 'bg-[#0B0F19]/10 border-transparent' : ''}
                `}
              >
                {hasStudied ? (
                  <Text className="text-base">🔥</Text>
                ) : isToday ? (
                  <Text className="text-indigo-400 font-extrabold text-sm">🎯</Text>
                ) : isFuture ? (
                  <Text className="text-slate-700 text-xs">💤</Text>
                ) : (
                  <View className="w-1.5 h-1.5 rounded-full bg-slate-800" />
                )}
              </View>

              <Text className={`text-[10px] mt-3 font-bold ${isToday ? 'text-indigo-400 font-black' : 'text-[#64748B]'}`}>
                {date.getDate()}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function SegmentedMasteryBar({ mastered, learning, total }: { mastered: number; learning: number; total: number }) {
  const unlearned = Math.max(0, total - mastered - learning);
  
  const mPct = total > 0 ? (mastered / total) * 100 : 0;
  const lPct = total > 0 ? (learning / total) * 100 : 0;
  const uPct = total > 0 ? (unlearned / total) * 100 : 100;

  const mWidth = useSharedValue(0);
  const lWidth = useSharedValue(0);
  const uWidth = useSharedValue(0);

  useEffect(() => {
    mWidth.value = withDelay(100, withSpring(mPct, { damping: 14 }));
    lWidth.value = withDelay(200, withSpring(lPct, { damping: 14 }));
    uWidth.value = withDelay(300, withSpring(uPct, { damping: 14 }));
  }, [mPct, lPct, uPct]);

  const mStyle = useAnimatedStyle(() => ({ width: `${mWidth.value}%` }));
  const lStyle = useAnimatedStyle(() => ({ width: `${lWidth.value}%` }));
  const uStyle = useAnimatedStyle(() => ({ width: `${uWidth.value}%` }));

  return (
    <View className="bg-[#131C2E] rounded-3xl p-6 border border-[#223150]/40 mb-6 shadow-xl">
      <Text className="text-[#64748B] text-[10px] font-bold tracking-widest uppercase mb-5">词汇掌握情况分布</Text>
      
      {/* Segmented Bar */}
      <View className="h-3 bg-[#0B0F19] rounded-full overflow-hidden flex-row border border-[#223150]/30 mb-6">
        {mastered > 0 && <Animated.View style={mStyle} className="h-full bg-emerald-500" />}
        {learning > 0 && <Animated.View style={lStyle} className="h-full bg-indigo-500" />}
        {unlearned > 0 && <Animated.View style={uStyle} className="h-full bg-[#1e293b]" />}
      </View>

      {/* Cards breakdown */}
      <View className="gap-3">
        <View className="flex-row items-center bg-[#0B0F19]/40 border border-[#223150]/20 rounded-2xl p-4">
          <View className="w-9 h-9 rounded-full bg-emerald-500/10 items-center justify-center mr-3.5">
            <Text className="text-base">🏆</Text>
          </View>
          <View className="flex-1">
            <Text className="text-white font-bold text-sm">已掌握 (Mastered)</Text>
            <Text className="text-[#64748B] text-[10px] mt-0.5">熟练度极高，记忆持久，已内化为长期记忆</Text>
          </View>
          <Text className="text-emerald-400 font-extrabold text-lg mr-1">{mastered} <Text className="text-slate-500 text-xs font-normal">词</Text></Text>
        </View>

        <View className="flex-row items-center bg-[#0B0F19]/40 border border-[#223150]/20 rounded-2xl p-4">
          <View className="w-9 h-9 rounded-full bg-indigo-500/10 items-center justify-center mr-3.5">
            <Text className="text-base">📖</Text>
          </View>
          <View className="flex-1">
            <Text className="text-white font-bold text-sm">学习中 (Learning)</Text>
            <Text className="text-[#64748B] text-[10px] mt-0.5">SM-2 遗忘曲线精确计算复习，攻坚突围中</Text>
          </View>
          <Text className="text-indigo-400 font-extrabold text-lg mr-1">{learning} <Text className="text-slate-500 text-xs font-normal">词</Text></Text>
        </View>

        <View className="flex-row items-center bg-[#0B0F19]/40 border border-[#223150]/20 rounded-2xl p-4">
          <View className="w-9 h-9 rounded-full bg-slate-700/15 items-center justify-center mr-3.5">
            <Text className="text-base">💤</Text>
          </View>
          <View className="flex-1">
            <Text className="text-white font-bold text-sm">待解锁 (Unlearned)</Text>
            <Text className="text-[#64748B] text-[10px] mt-0.5">当前激活词库中尚未触碰和学习的生词</Text>
          </View>
          <Text className="text-slate-400 font-extrabold text-lg mr-1">{unlearned} <Text className="text-slate-500 text-xs font-normal">词</Text></Text>
        </View>
      </View>
    </View>
  );
}

function LockedChartOverlay() {
  return (
    <View className="absolute inset-0 bg-[#131C2E]/90 items-center justify-center rounded-3xl border border-[#223150]/50 p-6 z-20">
      <Text className="text-3xl mb-3">📈</Text>
      <Text className="text-white font-bold text-base mb-1.5 text-center">学习曲线图蓄势待发</Text>
      <Text className="text-[#94A3B8] text-xs mb-5 text-center leading-5 px-4">
        本周你还没有学习记录哦！完成今天的词汇闯关，即可点亮专属的正确率曲线！
      </Text>
      <TouchableOpacity
        onPress={() => router.push('/(tabs)')}
        className="bg-gradient-to-r from-indigo-500 to-purple-600 active:from-indigo-650 active:to-purple-700 rounded-2xl py-3 px-6 shadow-md shadow-indigo-500/20"
      >
        <Text className="text-white font-bold text-xs">🚀 开启今日挑战</Text>
      </TouchableOpacity>
    </View>
  );
}

function MiniLineChart({ stats }: { stats: DailyStats }) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d.toISOString().slice(0, 10);
  });

  const values = days.map((d) => {
    const day = stats[d];
    return day && day.total > 0 ? day.correct / day.total : null;
  });

  const maxVal = 1;
  const chartH = 110; // Increased chart height for better visual layout
  const pointGap = CHART_WIDTH / 6;

  const points = values.map((v, i) => ({
    x: i * pointGap,
    y: v !== null ? chartH - (v / maxVal) * chartH : null,
    value: v,
  }));

  const validPoints = points.filter((p) => p.y !== null);
  const hasNoData = validPoints.length < 2;

  // Render horizontal grid lines
  const gridLines = [0.25, 0.5, 0.75, 1];

  return (
    <View style={{ height: chartH + 48 }} className="relative justify-end">
      {/* Background Grids */}
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: chartH }}>
        {gridLines.map((gl) => (
          <View
            key={gl}
            className="border-b border-dashed border-[#223150]/40 absolute left-0 right-0"
            style={{ top: chartH - gl * chartH }}
          />
        ))}
      </View>

      {/* Main Chart Area */}
      <View style={{ position: 'relative', height: chartH, width: CHART_WIDTH }} className="mt-2">
        {points.map((p, i) => {
          if (p.y === null) return null;
          
          return (
            <View key={i} style={{ position: 'absolute', left: p.x - 4, top: p.y - 4 }} className="items-center z-10">
              {/* Tooltip Bubble on top */}
              <View 
                className="bg-[#0B0F19] border border-[#223150]/60 rounded px-1.5 py-0.5 absolute -top-8 w-11 items-center shadow-lg"
                style={{ left: -18 }}
              >
                <Text className="text-[9px] font-extrabold text-indigo-400">
                  {Math.round((p.value ?? 0) * 100)}%
                </Text>
              </View>
              
              {/* Point Indicator */}
              <View
                className="w-2.5 h-2.5 rounded-full bg-indigo-500 border border-white/20 shadow-md shadow-indigo-500"
                style={{
                  shadowColor: '#6366f1',
                  shadowOffset: { width: 0, height: 0 },
                  shadowOpacity: 0.8,
                  shadowRadius: 6,
                }}
              />
            </View>
          );
        })}
      </View>

      {/* X Axis Labels */}
      <View className="flex-row justify-between mt-4 px-1 border-t border-[#223150]/30 pt-2.5" style={{ width: CHART_WIDTH }}>
        {days.map((d, i) => (
          <Text key={i} className="text-[#64748B] text-[10px] font-bold">
            {d.slice(5)}
          </Text>
        ))}
      </View>

      {/* Locked Glassmorphism Overlay */}
      {hasNoData && <LockedChartOverlay />}
    </View>
  );
}

export default function ProgressScreen() {
  const { progressMap, load } = useProgressStore();
  const { settings, wordlists, load: loadSettings, fetchWordlists } = useSettingsStore();
  const [stats, setStats] = useState<DailyStats>({});
  const [streak, setStreak] = useState(0);

  useEffect(() => {
    // Correctly fetch settings & list of wordlists so lexicon information is accessible
    load();
    loadSettings();
    fetchWordlists();
    statsStorage.get().then(setStats);
    calculateStreak().then(setStreak);
  }, []);

  const now = new Date();
  const thisWeekDates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    return d.toISOString().slice(0, 10);
  });

  const weekDays = thisWeekDates.filter((d) => stats[d]?.total > 0).length;
  const weekNew = thisWeekDates.reduce((acc, d) => acc + (stats[d]?.correct ?? 0), 0);
  const masteredCount = Object.values(progressMap).filter((p) => p.interval_days >= 21).length;
  const learningCount = Object.values(progressMap).filter((p) => p.repetitions > 0 && p.interval_days < 21).length;
  
  // Find currently active wordlist or fallback to standard Ogden-850 count (850 words)
  const activeWordlist = wordlists.find(w => w.id === settings.active_wordlist_id) 
    || wordlists.find(w => w.slug === settings.active_wordlist_slug);
  const totalLexicon = activeWordlist?.word_count ?? 850;

  return (
    <SafeAreaView className="flex-1 bg-[#0B0F19]">
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        {/* Header Block */}
        <View className="px-6 pt-6 pb-4 flex-row justify-between items-center">
          <View>
            <Text className="text-[#64748B] text-[10px] font-bold tracking-widest uppercase">个人数据</Text>
            <Text className="text-3xl font-extrabold text-white mt-1">学习进度</Text>
          </View>
          <View className="w-10 h-10 rounded-full bg-[#131C2E] border border-[#223150]/60 items-center justify-center shadow-md">
            <Text className="text-lg">🎓</Text>
          </View>
        </View>

        {/* Weekly Streak Calendar Component */}
        <View className="px-6">
          <WeeklyStreakCalendar stats={stats} streak={streak} />
        </View>

        {/* CEFR Level Roadmap Timeline */}
        <View className="px-6">
          <CEFRRoadmap wordCount={Object.keys(progressMap).length} />
        </View>

        {/* Highlight Stats Block */}
        <View className="px-6 mb-6">
          <View className="bg-[#131C2E] rounded-3xl p-6 border border-[#223150]/40 shadow-xl">
            <Text className="text-[#64748B] text-[10px] font-bold tracking-widest uppercase mb-5">本周概览</Text>
            <View className="flex-row gap-4">
              <View className="flex-1 items-center bg-[#0B0F19]/40 border border-[#223150]/20 rounded-2xl py-4">
                <Text className="text-3xl font-black text-indigo-400">{weekDays}</Text>
                <Text className="text-[#64748B] text-[10px] font-bold mt-2 uppercase tracking-wide">学习天数</Text>
              </View>
              <View className="flex-1 items-center bg-[#0B0F19]/40 border border-[#223150]/20 rounded-2xl py-4">
                <Text className="text-3xl font-black text-emerald-400">{weekNew}</Text>
                <Text className="text-[#64748B] text-[10px] font-bold mt-2 uppercase tracking-wide">答对题数</Text>
              </View>
              <View className="flex-1 items-center bg-[#0B0F19]/40 border border-[#223150]/20 rounded-2xl py-4">
                <Text className="text-3xl font-black text-amber-400">{masteredCount}</Text>
                <Text className="text-[#64748B] text-[10px] font-bold mt-2 uppercase tracking-wide">掌握生词</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Segmented Vocabulary Mastery Bar */}
        <View className="px-6">
          <SegmentedMasteryBar mastered={masteredCount} learning={learningCount} total={totalLexicon} />
        </View>

        {/* Accuracy chart */}
        <View className="px-6 mb-6">
          <View className="bg-[#131C2E] rounded-3xl p-6 border border-[#223150]/40 shadow-xl">
            <Text className="text-[#64748B] text-[10px] font-bold tracking-widest uppercase mb-5">近 7 天填空正确率</Text>
            <View className="px-2">
              <MiniLineChart stats={stats} />
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
