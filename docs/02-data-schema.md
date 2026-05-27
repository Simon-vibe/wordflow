# WordFlow PRD — 02 数据库表结构

## 总览

共 6 张表，按依赖关系排列：

```
users                用户账号
wordlists            词表（官方 + 用户自定义，预留）
words                单词总表
wordlist_words       词表与单词的关联
user_word_progress   用户对每个词的学习记录（核心表）
user_settings        用户设置
```

---

## 建表 SQL

### users

```sql
CREATE TABLE users (
  id          TEXT PRIMARY KEY,        -- UUID v4
  email       TEXT UNIQUE NOT NULL,
  password    TEXT NOT NULL,           -- bcrypt 加密
  created_at  INTEGER NOT NULL,        -- Unix timestamp
  updated_at  INTEGER NOT NULL
);
```

### wordlists

```sql
CREATE TABLE wordlists (
  id           TEXT PRIMARY KEY,       -- UUID v4
  name         TEXT NOT NULL,          -- 如 "Longman Communication 3000"
  slug         TEXT UNIQUE NOT NULL,   -- 如 "longman-3000"
  description  TEXT,
  word_count   INTEGER DEFAULT 0,
  is_system    INTEGER DEFAULT 1,      -- 1=官方词库 0=用户上传（预留）
  is_free      INTEGER DEFAULT 0,      -- 1=免费 0=付费（预留，暂不实现）
  owner_id     TEXT,                   -- 用户上传时记录归属（预留）
  created_at   INTEGER NOT NULL
);
```

### words

```sql
CREATE TABLE words (
  id          TEXT PRIMARY KEY,        -- UUID v4
  word        TEXT NOT NULL,           -- 单词原形，如 "achieve"
  pos         TEXT NOT NULL,           -- 词性：v. / n. / adj. / adv.
  definition  TEXT NOT NULL,           -- 中文释义
  example     TEXT NOT NULL,           -- 英文例句
  created_at  INTEGER NOT NULL
);

CREATE INDEX idx_words_word ON words(word);
```

### wordlist_words

```sql
CREATE TABLE wordlist_words (
  wordlist_id  TEXT NOT NULL,
  word_id      TEXT NOT NULL,
  sort_order   INTEGER NOT NULL,       -- 词在词表中的顺序，排课按此顺序取新词
  PRIMARY KEY (wordlist_id, word_id),
  FOREIGN KEY (wordlist_id) REFERENCES wordlists(id),
  FOREIGN KEY (word_id) REFERENCES words(id)
);

CREATE INDEX idx_wlw_wordlist ON wordlist_words(wordlist_id, sort_order);
```

### user_word_progress（核心表）

```sql
CREATE TABLE user_word_progress (
  id               TEXT PRIMARY KEY,   -- UUID v4
  user_id          TEXT NOT NULL,
  word_id          TEXT NOT NULL,
  ease_factor      REAL DEFAULT 2.5,   -- SM-2 熟悉度系数，初始 2.5
  interval_days    INTEGER DEFAULT 1,  -- 当前复习间隔（天）
  repetitions      INTEGER DEFAULT 0,  -- 连续答对次数
  next_review_date TEXT NOT NULL,      -- ISO 日期字符串 YYYY-MM-DD
  last_rating      TEXT,               -- 最近一次自评：know / blur / no
  updated_at       INTEGER NOT NULL,   -- Unix timestamp，用于同步冲突判断
  UNIQUE(user_id, word_id),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (word_id) REFERENCES words(id)
);

CREATE INDEX idx_uwp_user_review ON user_word_progress(user_id, next_review_date);
```

### user_settings

```sql
CREATE TABLE user_settings (
  user_id              TEXT PRIMARY KEY,
  active_wordlist_id   TEXT,           -- 当前激活的词库 ID，只能一个
  daily_new_words      INTEGER DEFAULT 20,  -- 每日新词上限
  daily_mode           TEXT DEFAULT 'dynamic',  -- dynamic / fixed
  updated_at           INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (active_wordlist_id) REFERENCES wordlists(id)
);
```

---

## 关键设计说明

### 学习记录绑定词，不绑定词库

`user_word_progress` 的主键是 `(user_id, word_id)`，不包含 `wordlist_id`。

用户从 Ogden 850 切换到 Longman 3000，已学词的 SM-2 记录完整保留。两个词库都包含的词（如 achieve）不会重置进度。

### 词库切换规则

- 同一时间只能有一个激活词库，存在 `user_settings.active_wordlist_id`
- 切换词库时只更新这个字段，不删除任何学习记录
- 切换后今日任务重新生成，但已有的到期复习词仍然保留

### 付费字段预留

`wordlists.is_free` 字段现阶段写入但不做鉴权判断，所有词库对所有用户开放。待商业化逻辑设计完成后，在 Workers API 层加入权限检查即可，不需要修改表结构。

### updated_at 用途

`user_word_progress.updated_at` 是 Unix timestamp（毫秒），用于多端同步时的冲突判断，取最新的一条。详见 `07-offline-sync.md`。
