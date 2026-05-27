# WordFlow PRD — 07 离线策略和数据同步

## 设计原则

**本地优先（Local First）**：所有学习功能在无网络时完全可用。网络仅用于同步数据和 AI 生成内容，不影响核心学习体验。

---

## 本地存储结构

使用 AsyncStorage，按 key 组织：

```
user:profile          用户基本信息和 JWT token
user:settings         用户设置（每日模式、词数等）
wordlist:{slug}       词库单词数据（首次激活时缓存）
progress:all          所有词的 SM-2 学习记录
progress:pending      待同步的学习记录队列
task:today            今日任务快照
stats:daily           每日答题统计（近 30 天）
```

---

## 数据同步流程

### 场景 1：正常完成今日任务

```
用户完成最后一个词的自评
  → SM-2 更新写入 progress:all（本地）
  → 有网络？
      是 → 调用 POST /progress/sync，清空 progress:pending
      否 → 写入 progress:pending 队列，等待网络恢复
```

### 场景 2：中途退出，当天重新打开

```
读取 task:today.task_date
  → 等于今天？
      是 → 从 task:today.current_index 恢复，继续任务
      否 → 触发同步（见场景 4），重新排课
```

### 场景 3：网络恢复

```
App 监听网络状态变化（NetInfo）
网络从断开变为连接时：
  → 检查 progress:pending 是否有数据
  → 有 → 静默调用 POST /progress/sync
  → 同步成功 → 清空 progress:pending
  → 同步失败 → 保留队列，下次重试
```

### 场景 4：跨端同步（新设备或次日打开）

```
App 启动时检查：
  上次同步时间 > 8 小时，或 task:today.task_date < 今天

触发完整同步：
  Step 1: 先上传本地 pending 记录（POST /progress/sync）
  Step 2: 拉取服务端最新记录（GET /progress）
  Step 3: 逐条对比 updated_at，取较大值
  Step 4: 更新本地 progress:all
  Step 5: 重新排课，生成新的 task:today
```

---

## 冲突处理规则

唯一规则：**取 updated_at 较大（较新）的记录**。

```javascript
function mergeRecord(local, remote) {
  if (!local) return remote;
  if (!remote) return local;
  return local.updated_at >= remote.updated_at ? local : remote;
}
```

理由：SM-2 数据越新越准确，新的自评结果应该覆盖旧的。

---

## 词库数据缓存

词库数据（单词列表）体积较大，缓存策略：

```
首次激活词库  →  下载完整词库数据，存入 wordlist:{slug}
后续使用      →  直接读本地，不再请求服务端
词库更新      →  版本号比对（GET /wordlists 返回 version 字段）
               →  版本不同则重新下载
```

---

## 离线时的功能降级

| 功能 | 有网 | 无网 |
|------|------|------|
| 认识单词 | 正常 | 正常（本地词库） |
| 闯关填空 | 正常 | 正常（本地预生成题） |
| 通关短文 | 正常 | 降级：显示词列表+释义，无短文 |
| 复习填空题 | AI 实时生成 | 使用本地缓存题，无缓存则跳过 |
| 结果同步 | 即时同步 | 本地保存，网络恢复后同步 |

无网时通关短文降级提示：

```
「当前无网络连接，短文暂时无法生成。
 以下是今天学的词——你已经完成了填空测试，做得很好！」
 [词列表展示]
 [完成今日课程] 按钮
```

---

## 今日任务快照结构

```javascript
// AsyncStorage key: 'task:today'
{
  task_date: "2024-01-15",          // 任务日期
  total_words: 20,                   // 总词数
  word_queue: [                      // 剩余待学词（已完成的移除）
    { word_id: "uuid", type: "new" | "review" }
  ],
  completed_word_ids: ["uuid", ...], // 已完成词 ID
  current_index: 3,                  // 当前在第几个词（0起始）
  phase: "recognize" | "quiz" | "passage" | "result",  // 当前阶段
  quiz_score: { correct: 0, total: 0 }  // 闯关题答题情况
}
```

---

## 注意事项

1. AsyncStorage 是异步操作，所有读写必须 await，避免竞态条件
2. progress:pending 写入时使用 word_id 作为 key 去重，同一个词多次更新只保留最新一条
3. 同步接口调用失败不影响用户继续学习，静默重试即可，不弹错误提示
4. JWT token 过期（401）时清除本地登录状态，跳转登录页，本地学习数据保留不删除
