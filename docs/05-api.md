# WordFlow PRD — 05 Workers API 接口定义

## 基础规范

```
Base URL      https://api.wordflow.app（Cloudflare Workers 自定义域名）
协议          HTTPS
数据格式      JSON
鉴权方式      Bearer Token（JWT）
              Header: Authorization: Bearer <token>
时间格式      Unix timestamp（毫秒）或 ISO 日期字符串（YYYY-MM-DD）
```

### 统一响应格式

```json
// 成功
{ "ok": true, "data": { ... } }

// 失败
{ "ok": false, "error": "错误信息" }
```

---

## 鉴权接口

### POST /auth/register

注册新账号，无需邮箱验证。

**Request**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response**
```json
{
  "ok": true,
  "data": {
    "token": "eyJhbGci...",
    "user": { "id": "uuid", "email": "user@example.com" }
  }
}
```

**错误情况**
```
400  邮箱格式不正确
400  密码少于 8 位
409  邮箱已被注册
```

---

### POST /auth/login

**Request**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response**
```json
{
  "ok": true,
  "data": {
    "token": "eyJhbGci...",
    "user": { "id": "uuid", "email": "user@example.com" }
  }
}
```

**错误情况**
```
401  邮箱或密码错误
```

---

### POST /auth/google

Google OAuth 登录，接收前端拿到的 Google ID Token。

**Request**
```json
{ "id_token": "google_id_token_string" }
```

**Response** 同 /auth/login

---

## 词库接口

### GET /wordlists

获取所有可用词库列表。无需鉴权。

**Response**
```json
{
  "ok": true,
  "data": [
    {
      "id": "uuid",
      "name": "Ogden's Basic English 850",
      "slug": "ogden-850",
      "description": "...",
      "word_count": 850,
      "is_free": 1
    }
  ]
}
```

---

### GET /wordlists/:slug/words

获取词库中的所有单词，用于本地缓存。

**Response**
```json
{
  "ok": true,
  "data": {
    "wordlist_id": "uuid",
    "words": [
      {
        "id": "uuid",
        "word": "achieve",
        "pos": "v.",
        "definition": "实现，达到（目标）",
        "example": "She worked hard to achieve her goals.",
        "sort_order": 1
      }
    ]
  }
}
```

---

## 学习进度同步接口

### POST /progress/sync

批量同步用户学习记录。客户端本地计算完成后调用。

**Request**
```json
{
  "records": [
    {
      "word_id": "uuid",
      "ease_factor": 2.5,
      "interval_days": 4,
      "repetitions": 2,
      "next_review_date": "2024-01-20",
      "last_rating": "know",
      "updated_at": 1705123456789
    }
  ]
}
```

**服务端处理逻辑**

对每条记录，与 D1 中已有记录对比 `updated_at`，取较大值（较新的）写入。新记录直接插入。

**Response**
```json
{ "ok": true, "data": { "synced": 5 } }
```

---

### GET /progress

拉取用户所有学习记录，用于新设备首次登录或跨端同步。

**Response**
```json
{
  "ok": true,
  "data": {
    "records": [
      {
        "word_id": "uuid",
        "ease_factor": 2.5,
        "interval_days": 4,
        "repetitions": 2,
        "next_review_date": "2024-01-20",
        "last_rating": "know",
        "updated_at": 1705123456789
      }
    ]
  }
}
```

---

## 用户设置接口

### GET /settings

**Response**
```json
{
  "ok": true,
  "data": {
    "active_wordlist_id": "uuid",
    "daily_new_words": 20,
    "daily_mode": "dynamic"
  }
}
```

---

### PUT /settings

**Request**
```json
{
  "active_wordlist_id": "uuid",
  "daily_new_words": 20,
  "daily_mode": "dynamic"
}
```

所有字段均为可选，只传需要更新的字段。

---

## AI 生成接口

### POST /ai/passage

生成通关短文。在用户完成闯关填空后调用，后台异步生成。

**Request**
```json
{
  "words": [
    { "word": "achieve", "pos": "v.", "definition": "实现，达到" },
    { "word": "affect",  "pos": "v.", "definition": "影响" },
    { "word": "allow",   "pos": "v.", "definition": "允许" },
    { "word": "appear",  "pos": "v.", "definition": "出现；看起来" },
    { "word": "apply",   "pos": "v.", "definition": "应用；适用" }
  ]
}
```

**Response**
```json
{
  "ok": true,
  "data": {
    "passage": "Sarah had always wanted to achieve something meaningful...",
    "highlights": ["achieve", "affect", "allow", "appeared", "apply"]
  }
}
```

---

### POST /ai/question

生成复习阶段的填空题（首次学习使用预生成题，复习阶段调用此接口）。

**Request**
```json
{
  "word": "achieve",
  "pos": "v.",
  "definition": "实现，达到（目标）",
  "example": "She worked hard to achieve her goals."
}
```

**Response**
```json
{
  "ok": true,
  "data": {
    "sentence": "It takes years of practice to _____ true mastery.",
    "answer": "achieve",
    "options": ["achieve", "affect", "apply", "allow"],
    "hint": "实现真正的精通"
  }
}
```

服务端接收后先查缓存（D1 的 ai_question_cache 表），命中则直接返回，未命中则调用 Claude API 生成并缓存。

---

## JWT 规范

```
算法      HS256
有效期    30 天
Payload:
  {
    "sub": "user_id",
    "email": "user@example.com",
    "iat": 1705123456,
    "exp": 1707715456
  }
密钥      存储在 Cloudflare Workers 环境变量 JWT_SECRET
```

Token 过期后客户端收到 401，引导用户重新登录。暂不实现 refresh token。
