export interface CEFRLevelInfo {
  level: string;
  name: string;
  min: number;
  max: number;
  color: string;
  bgColor: string;
  progressColor: string;
  description: string;
}

export const CEFR_LEVELS: CEFRLevelInfo[] = [
  { level: 'Pre-A1', name: '起步', min: 0, max: 500, color: 'text-slate-400', bgColor: 'bg-slate-500/10', progressColor: 'bg-slate-500', description: '正在积累最基础的词汇' },
  { level: 'A1', name: '入门 Beginner', min: 500, max: 1000, color: 'text-emerald-400', bgColor: 'bg-emerald-500/10', progressColor: 'bg-emerald-500', description: '能理解最基础的日常表达' },
  { level: 'A2', name: '初级 Elementary', min: 1000, max: 2000, color: 'text-sky-400', bgColor: 'bg-sky-500/10', progressColor: 'bg-sky-500', description: '能理解简单句子和常用表达' },
  { level: 'B1', name: '中级 Intermediate', min: 2000, max: 3000, color: 'text-indigo-400', bgColor: 'bg-indigo-500/10', progressColor: 'bg-indigo-500', description: '能处理日常旅行、工作、学习的话题' },
  { level: 'B2', name: '中高级 Upper-Int', min: 3000, max: 5000, color: 'text-purple-400', bgColor: 'bg-purple-500/10', progressColor: 'bg-purple-500', description: '能理解复杂文章，与母语者流畅交流' },
  { level: 'C1', name: '高级 Advanced', min: 5000, max: 8000, color: 'text-pink-400', bgColor: 'bg-pink-500/10', progressColor: 'bg-pink-500', description: '能流利表达，理解隐含意义' },
  { level: 'C2', name: '精通 Mastery', min: 8000, max: 15000, color: 'text-amber-400', bgColor: 'bg-amber-500/10', progressColor: 'bg-amber-500', description: '语言使用接近或达到母语水平' },
];

export function getCEFRLevelInfo(wordCount: number): {
  current: CEFRLevelInfo;
  next: CEFRLevelInfo | null;
  percent: number;
  remaining: number;
} {
  const currentIdx = CEFR_LEVELS.findIndex(
    (lvl) => wordCount >= lvl.min && wordCount < lvl.max
  );
  
  const current = currentIdx === -1 
    ? CEFR_LEVELS[CEFR_LEVELS.length - 1] 
    : CEFR_LEVELS[currentIdx];
    
  const next = currentIdx !== -1 && currentIdx < CEFR_LEVELS.length - 1 
    ? CEFR_LEVELS[currentIdx + 1] 
    : null;

  const range = current.max - current.min;
  const progress = wordCount - current.min;
  const percent = Math.min(Math.max((progress / range) * 100, 0), 100);
  const remaining = next ? next.min - wordCount : 0;

  return { current, next, percent, remaining };
}
