# WordFlow PRD — 06 AI Prompt 规范

## 模型选择

所有 AI 生成使用 `claude-sonnet-4-20250514`。

---

## 通关短文生成

### Prompt 模板

```
System:
You are an English learning content writer. Your task is to write short reading passages for language learners. Always respond with valid JSON only, no markdown, no explanation.

User:
Write a short English passage for language learners using ALL of the following words. 

Words to include:
{{words_list}}
(Format: word (part of speech) - Chinese meaning)

Requirements:
1. Every word in the list must appear at least once
2. Each word must be used with the correct part of speech
3. The passage must have logical coherence — not forced
4. Difficulty level: A2-B1 (simple, clear sentences)
5. Length: 80-120 words
6. Natural, engaging tone

Respond with this JSON format:
{
  "passage": "the full passage text",
  "highlights": ["exact word forms used in the passage, in order of appearance"]
}
```

### 示例输入

```
Words to include:
- achieve (v.) - 实现，达到
- affect (v.) - 影响
- allow (v.) - 允许
- appear (v.) - 出现；看起来
- apply (v.) - 应用；适用
```

### 示例输出

```json
{
  "passage": "Sarah had always wanted to achieve something meaningful in her career. She knew that stress could affect her focus, so she learned to allow herself regular breaks. One day, a new opportunity appeared — a job that seemed to apply everything she had worked toward. She took a deep breath and decided to go for it.",
  "highlights": ["achieve", "affect", "allow", "appeared", "apply"]
}
```

### 质量校验（服务端）

生成后服务端验证：
1. 所有词是否都在 passage 中出现
2. JSON 格式是否合法
3. passage 长度是否在 60-150 词之间

验证失败则重试一次，两次失败返回 500，客户端显示降级内容（仅展示词列表+释义）。

---

## 复习填空题生成

### Prompt 模板

```
System:
You are an English vocabulary test writer. Create fill-in-the-blank questions for language learners. Always respond with valid JSON only, no markdown, no explanation.

User:
Create one fill-in-the-blank question for the following English word.

Word: {{word}}
Part of speech: {{pos}}
Chinese meaning: {{definition}}
Example sentence: {{example}}

Requirements:
1. Write a NEW sentence (do not copy the example sentence)
2. The blank (___) should be filled with the target word or a common inflected form
3. The sentence should make the correct answer clear from context
4. Difficulty: B1 level
5. Provide 4 options: the correct answer + 3 plausible distractors (same part of speech, similar frequency)
6. Provide a short Chinese hint (4-8 characters) that describes the context

Respond with this JSON format:
{
  "sentence": "sentence with ___ as the blank",
  "answer": "correct answer",
  "options": ["option1", "option2", "option3", "option4"],
  "hint": "Chinese hint"
}

The options array must be shuffled (correct answer not always first).
```

### 缓存策略

生成的题目存入 D1 的 `ai_question_cache` 表：

```sql
CREATE TABLE ai_question_cache (
  id          TEXT PRIMARY KEY,
  word_id     TEXT NOT NULL,
  sentence    TEXT NOT NULL,
  answer      TEXT NOT NULL,
  options     TEXT NOT NULL,   -- JSON 数组字符串
  hint        TEXT NOT NULL,
  created_at  INTEGER NOT NULL
);

CREATE INDEX idx_cache_word ON ai_question_cache(word_id);
```

查询逻辑：
1. 查 `ai_question_cache` 中该 `word_id` 的题目
2. 命中且题目数 >= 3 → 随机取一道返回
3. 未命中或题目不足 → 调用 Claude API 生成，存入缓存后返回

---

## 预生成题目（首次学习）

词库录入时，为每个词预先生成 3-5 道填空题，存入 `ai_question_cache`。

预生成脚本使用相同的 Prompt 模板，批量调用 Claude API，结果写入 D1。

词库上线前必须完成预生成，确保首次学习体验不依赖实时 AI 调用。

---

## 成本控制

```
通关短文       约 400 input + 200 output tokens／次
               每用户每天 1 次 → 约 $0.001／用户／天

复习题生成     约 200 input + 150 output tokens／次
               有缓存机制，实际调用远少于复习次数

预生成题目     一次性成本，按词库规模估算
               Longman 3000 × 3题 = 9000 次调用
               约 $5-10 一次性费用
```
