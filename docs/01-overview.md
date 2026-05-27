# WordFlow PRD — 01 产品概览

## 产品定位

WordFlow 是一款以「持续使用」为核心设计目标的英语词汇学习应用，支持 iOS、Android、Web 三端。

目标用户是想学好英语的人，无论是备考、职场还是日常提升。用户切换词库即可适配不同目标，产品本身不区分用户类型。

---

## 核心设计原则

### 1. 学习闭环必须在一次 session 内完成

每次打开 app，用户完成一个完整的学习单元：

```
认识单词 → 闯关填空 → 通关短文 → 结果页
```

用户离开时必须有「我今天完成了一件事」的感觉，而不是「我背了几个词」。

### 2. 成就感来自「会用」，不是「背过」

- 填空题验证用户能在语境中使用这个词
- 通关短文让用户发现「这段话我全看懂了」
- 结果页展示每个词的掌握状态，进度可见

### 3. 最小阻力原则

- 今日任务由系统自动排课，用户不需要做任何决策
- 每日学习时间控制在 10 分钟以内
- 离线可用，没有网络也能正常学习
- 中途退出后可从断点继续，不丢失进度

### 4. 苹果级交互体验

所有动画和手势必须达到原生 iOS 体验标准：
- 页面切换使用原生导航动画
- 所有交互动画跑在 UI 线程，不受 JS 线程影响
- 手势响应延迟 < 16ms
- 使用 React Native Reanimated + Gesture Handler 实现

---

## 支持平台

| 平台 | 技术方案 | 阶段 |
|------|----------|------|
| Web | Expo for Web + Cloudflare Pages | 第一阶段 |
| iOS | Expo EAS 打包 | 第二阶段 |
| Android | Expo EAS 打包 | 第二阶段 |

---

## 技术栈总览

```
前端框架    React Native + Expo (SDK 51+)
动画        React Native Reanimated v3
手势        React Native Gesture Handler v2
样式        NativeWind v4 (Tailwind CSS 语法)
本地存储    AsyncStorage (学习进度本地缓存)
后端        Cloudflare Workers (API 层)
数据库      Cloudflare D1 (SQLite)
鉴权        Workers + JWT (jose 库)
AI 生成     Anthropic Claude API (通关短文 + 复习题)
部署 Web    Cloudflare Pages
部署 App    Expo EAS Build
```

---

## 商业化结构

词库分免费和付费两类，数据结构现阶段预留字段，付费功能暂不实现。

```
免费词库    Ogden's Basic English 850
付费词库    Longman Communication 3000、COCA 5000 等
```

用户账号体系不区分免费/付费用户等级，商业化逻辑后续单独设计。

---

## 文档结构

本 PRD 分以下文件组织：

```
01-overview.md        产品概览（本文件）
02-data-schema.md     数据库表结构
03-algorithm.md       SM-2 算法 + 排课逻辑
04-user-flow.md       完整用户流程和界面说明
05-api.md             Workers API 接口定义
06-ai-prompts.md      AI 生成题目和短文的 Prompt 规范
07-offline-sync.md    离线策略和数据同步规则
```

每次开始新功能开发前，先读 01-overview.md 和对应模块的文档。
