# HnieOJ Frontend 1.0.0

这个分支沿用 Vue 3 与 Naive UI 的现有页面，通过同源的 `/api` 对接 [Go 后端](https://github.com/haoran37/HnieOJ-backend/tree/single-host)。先启动后端，然后在本仓库执行 `pnpm install --frozen-lockfile` 和 `pnpm dev`。Vite 默认代理到 `127.0.0.1:8080`。

部署时把 `pnpm build` 生成的 `dist` 目录交给 Go 服务托管。服务会处理页面刷新和深链接。单独的静态站点无法处理登录、提交与评测。详见后端 README。

## 功能概览

### OJ 端

- 首页、题库、题目详情与提交流程
- 题单、比赛报名与取消、作业
- 提交状态列表与详情
- 排行榜、公告、讨论区
- 用户中心、个人消息、资料审核、成就申请与账号设置

### 管理端

- 仪表盘
- 内容管理（公告 / 通知）
- 用户管理（列表 / 注册申请 / 资料变更 / 成就审核 / 权限）
- 题目、题单、比赛、作业管理
- 讨论与系统管理

## 技术栈

- Vue 3 + TypeScript + Vite
- Vue Router + Pinia
- Naive UI
- Vue I18n（`zh` / `en`）
- CodeMirror 6、ECharts、v-md-editor

## 环境要求

- Node.js `^20.19.0 || >=22.12.0`
- pnpm（建议使用最新稳定版）

## 快速开始

```bash
pnpm install
pnpm dev
```

## 常用命令

```bash
pnpm build       # 类型检查 + 生产构建
pnpm build-only  # 仅构建
pnpm type-check  # vue-tsc 类型检查
pnpm lint        # eslint 自动修复
pnpm lint:all    # lint + UTF-8 编码检查
pnpm preview     # 预览 dist 产物
```

## 目录结构

```text
src/
├─assets/         # 静态资源
├─components/     # 通用组件
├─composables/    # 组合式业务逻辑
│  ├─admin/       # 管理端
│  └─oj/          # OJ 端
├─i18n/           # 国际化
├─layouts/        # 页面布局（前台/后台骨架）
├─router/         # 路由定义与路由守卫
├─stores/         # Pinia 全局状态管理
├─styles/         # 全局样式
├─types/          # TypeScript 类型定义
├─utils/          # 通用工具函数
└─views/          # 
   ├─admin/       # 管理端页面
   ├─auth/        # 登录/注册等认证页面
   ├─error/       # 错误页（403/404 等）
   ├─oj/          # OJ 端页面
   └─special/     # 特殊场景页面（比赛模式/维护模式等）
```

## 开发说明

- 接口封装在 `src/utils/api.ts`，数据类型在 `src/utils/dto.ts`。页面逻辑按功能放在 `src/composables`。
- 初始化时使用 `/api/me` 恢复登录。写请求使用同源会话和 `X-OJ-Request`。部署时保留 `/api` 路径。
- 本地可用 `pnpm type-check`、`pnpm exec eslint . --quiet` 和 `pnpm lint:encoding` 检查代码。
- `scripts/*.cjs` 是浏览器回归脚本，`playwright-core` 已包含在开发依赖中。每个脚本需要一个使用新数据库、监听 `127.0.0.1:8080` 的后端，初始管理员密码为 `test-only-123`、注册策略为 `open`；可用 `OJ_BROWSER_EXE` 指定本机 Chromium/Edge。`usage-completeness-smoke.cjs` 覆盖置顶资讯、通知撤回、比赛取消报名、成就证明和审核反馈。
- 比赛报名、题单、作业和后台编辑的字段以 `src/composables/admin/activity.ts` 与 `src/utils/dto.ts` 为准。修改界面时保留现有 API 字段、权限边界和用户可见的状态含义。
- 页面和比赛模式不依赖外部字体或默认头像。题目导出支持 JSON 和含题面图片、测试点的 ZIP；批量导入支持当前 JSON、ZIP 及旧版 HNIEOJ ZIP，遇到冲突时整批取消。成就申请必须附本人图片或 PDF 证明。远程评测与第三方账号绑定仍留待后续。

## Markdown 图片

上传、粘贴或拖入图片后，编辑器会插入 `![图片](/api/resources/123 "width=100% align=center")`。宽度支持 1% 至 100% 或 1px 至 4096px，对齐方式可填 left、center 或 right。执行 `node scripts/markdown-images-smoke.mjs` 可独立检查编辑器与预览。

## 许可证

本项目使用 [MIT License](./LICENSE) 开源。
