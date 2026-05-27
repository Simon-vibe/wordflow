# WordFlow — 项目说明

## 给 Claude Code 的说明

这是 WordFlow 英语词汇学习 App 的产品规格文档。开始任何开发任务前，请先阅读相关文档。

## 文档索引

| 文件 | 内容 | 何时阅读 |
|------|------|----------|
| 01-overview.md | 产品定位、设计原则、技术栈总览 | 每次开始任务前必读 |
| 02-data-schema.md | 数据库表结构和建表 SQL | 涉及数据库时 |
| 03-algorithm.md | SM-2 算法实现 + 排课逻辑 | 涉及学习记录和任务生成时 |
| 04-user-flow.md | 所有界面说明和动画规范 | 涉及 UI 开发时 |
| 05-api.md | Workers API 接口定义 | 涉及前后端接口时 |
| 06-ai-prompts.md | AI 生成 Prompt 模板和缓存策略 | 涉及通关短文和题目生成时 |
| 07-offline-sync.md | 离线策略和数据同步规则 | 涉及本地存储和同步时 |

## 推荐开发顺序

```
Phase 1: 基础搭建
  1. Expo 项目初始化，配置 NativeWind + Reanimated
  2. Cloudflare D1 建表（02-data-schema.md）
  3. Workers 鉴权接口（05-api.md：/auth/*）
  4. 登录 / 注册页面

Phase 2: 核心学习流程
  5. 词库数据导入（Ogden 850 先上）
  6. 词库接口（05-api.md：/wordlists/*）
  7. 本地存储层（07-offline-sync.md）
  8. SM-2 算法模块（03-algorithm.md）
  9. 排课逻辑（03-algorithm.md）
  10. 首页
  11. 认识单词页面
  12. 闯关填空页面
  13. 通关短文页面（含 AI 接口）
  14. 结果页面

Phase 3: 完善
  15. 进度同步接口（05-api.md：/progress/*）
  16. Onboarding 流程
  17. 词库页 / 进度页 / 设置页
  18. 离线降级处理
```
