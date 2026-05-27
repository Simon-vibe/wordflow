# WordFlow PRD — 03 算法：SM-2 + 排课逻辑

## SM-2 间隔重复算法

### 算法来源

使用经典 SM-2 算法（SuperMemo 2），这是 Anki 等主流记忆软件的核心算法，经过数十年验证。

### 自评评分映射

用户自评三个选项映射到 SM-2 的 q 值（0-5）：

```
know（认识）   →  q = 4
blur（模糊）   →  q = 2
no（不认识）   →  q = 1
```

### SM-2 核心公式

```javascript
function sm2(card, q) {
  // card: { ease_factor, interval_days, repetitions }
  // q: 用户评分 1 / 2 / 4

  let { ease_factor, interval_days, repetitions } = card;

  if (q >= 3) {
    // 答对：更新间隔
    if (repetitions === 0) {
      interval_days = 1;
    } else if (repetitions === 1) {
      interval_days = 6;
    } else {
      interval_days = Math.round(interval_days * ease_factor);
    }
    repetitions += 1;
  } else {
    // 答错或模糊：重置
    repetitions = 0;
    interval_days = 1;
  }

  // 更新熟悉度系数
  ease_factor = ease_factor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  ease_factor = Math.max(1.3, ease_factor); // 最小值 1.3，防止间隔无限压缩

  // 计算下次复习日期
  const nextDate = addDays(today(), interval_days);

  return { ease_factor, interval_days, repetitions, next_review_date: nextDate };
}
```

### 特殊处理：no（不认识）

评分为 no（q=1）时，除了 SM-2 正常计算外，还需要：

1. 将该词插入**当前学习队列末尾**，本轮结束前再做一遍
2. SM-2 数据立即更新到本地（interval 重置为 1，next_review_date 为明天）

### 更新时机

```
用户完成每个词的自评  →  立即更新本地 AsyncStorage
完成整个今日任务      →  触发一次同步到 D1
未完成任务超过 00:00  →  下次打开 app 时触发同步
```

注意：SM-2 计算完全在客户端本地执行，不需要请求 Workers。

---

## 今日任务排课逻辑

### 触发时机

以下情况触发排课（重新生成今日任务）：

1. 用户当天首次打开 app
2. 用户切换激活词库
3. 用户修改每日设置后手动刷新

### 排课步骤

```
Step 1: 查询到期复习词
  从本地 user_word_progress 中取：
  next_review_date <= 今天（YYYY-MM-DD）
  全部纳入今日任务，无上限

Step 2: 判断新词配额
  如果 复习词数量 >= 每日新词上限
    → 今日只复习，不加新词
    → 首页提示「今天复习任务较多，新词明天继续」
  如果 复习词数量 < 每日新词上限
    → 新词配额 = 每日新词上限 - 复习词数量

Step 3: 计算新词数量
  固定模式（daily_mode = 'fixed'）：
    新词数量 = min(新词配额, daily_new_words)

  动态模式（daily_mode = 'dynamic'）：
    取近 7 天正确率（闯关填空题答对率）
    正确率 > 85%  →  新词配额 × 1.1（上调 10%，取整）
    正确率 60-85% →  新词配额不变
    正确率 < 60%  →  新词配额 × 0.8（下调 20%，取整）
    最终新词数量 = min(调整后配额, daily_new_words)

Step 4: 取新词
  从当前激活词库的 wordlist_words 按 sort_order 升序排列
  过滤掉本地 user_word_progress 中已有记录的词
  取前 N 个（N = Step 3 计算结果）

Step 5: 合并任务列表
  今日任务 = 复习词列表 + 新词列表
  复习词排在前面，新词排在后面
  每个词标注来源：review / new
```

### 中途退出恢复逻辑

```
用户退出时保存快照到本地：
  {
    task_date: "2024-01-15",      // 任务日期
    word_queue: [...],             // 剩余词队列（已完成的词移除）
    completed_words: [...],        // 已完成的词 ID 列表
    current_index: 3               // 当前进行到第几个词
  }

下次打开时：
  如果 task_date === 今天  →  从 current_index 恢复，继续未完成的任务
  如果 task_date < 今天   →  丢弃快照，重新排课生成新任务
```

### 每日新词上限默认值

```
默认值：20 词／天
可选范围：5 / 10 / 20 / 30 / 50
```

---

## 正确率计算方式

近 7 天正确率 = 近 7 天内闯关填空题答对数 / 总答题数

数据存在本地，结构：

```javascript
// 本地存储 key: 'daily_stats'
{
  "2024-01-15": { correct: 18, total: 20 },
  "2024-01-14": { correct: 15, total: 20 },
  // ...
}
```
