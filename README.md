<div align="center">

# HnieOJ

**面向高校程序设计课程、算法训练与校内竞赛的现代化在线评测平台**

<p>
  <a href="https://github.com/haoran37/HnieOJ/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/haoran37/HnieOJ/ci.yml?branch=main&amp;style=flat-square&amp;label=CI" alt="CI"></a>
  <img src="https://img.shields.io/badge/version-0.x_dev-e5a12b?style=flat-square" alt="0.x 开发中">
  <img src="https://img.shields.io/badge/Vue-3.5-42b883?style=flat-square" alt="Vue 3.5">
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square" alt="TypeScript 5">
  <img src="https://img.shields.io/badge/Naive_UI-2-18a058?style=flat-square" alt="Naive UI 2">
  <img src="https://img.shields.io/badge/Vite-7-646cff?style=flat-square" alt="Vite 7">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-3977c3?style=flat-square" alt="MIT License"></a>
</p>

<p>
  <a href="#核心特性">核心特性</a> ·
  <a href="#界面预览">界面预览</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#技术栈与目录结构">技术栈与目录</a> ·
  <a href="#相关仓库">相关仓库</a> ·
  <a href="#参与贡献与许可">参与贡献</a>
</p>

</div>

![HnieOJ 题面，包含题目描述、数学公式、样例与提交入口](docs/images/problem.png)

HnieOJ 是由 **HNIEACM / ACMLabs-E313** 维护的在线评测系统，覆盖从日常 A + B 练习、课程班级作业到校内 ACM/OI 竞赛的全流程。采用单机优先架构与离线友好设计，无需依赖外部字体 CDN 或外部默认头像即可在内网机房稳定运行。

> [!NOTE]
> 当前处于 **0.x 预发布准备阶段**，核心教学、训练、竞赛、评分与贡献计算、站内赛后查重（JPlag）与单机评测流程均已实现，正在进行发布前的压力测试与收尾整理。

## 核心特性

- **刷题与训练**：支持按难度、算法标签、多来源与题面关键词组合检索；题面内置 Markdown 与 KaTeX 数学公式渲染；集成 CodeMirror 6 在线编辑器，支持源码文件上传与标签页级草稿保存；支持实时评测状态跟踪、收藏与题单进度管理。
- **课程与班级作业**：基于「学院 → 年级 → 行政班级」三级组织架构，按角色隐式收敛数据域（学生仅见本班，教师/助教仅见所带班级，管理员可见全局）；支持按班级或限定名单发布作业、查看应交/已交人数与逐题得分，并一键导出 `.xlsx` 成绩单。
- **校内竞赛引擎**：原生支持 ACM / OI 双赛制、个人赛与团队赛；提供公开报名、口令、私有（本场专属比赛账号，赛后自动失效）三种权限模式；支持赛前封榜、比赛公告、CSV / Excel 榜单导出与全站「比赛模式」聚焦锁定。
- **社区、消息与成就**：提供全站公告（含置顶与强制确认弹窗）、定向通知与基于 SSE 的实时消息提醒、题目关联讨论与回答投票，以及个人成就证明（图片/PDF）提交与审核流程。
- **现代化界面与后台**：全局支持浅色 / 暗色双主题自适应；所有字体与静态资源完全离线可用；内置 ECharts 运维仪表盘（提交趋势、通过率、服务器资源）与完整管理后台（用户、组织、题库、ZIP 测试点、重判、审计日志与系统配置）。

## 界面预览

| 题库列表（暗色主题） | 在线编程与代码提交 |
| :---: | :---: |
| [![题库列表暗色模式](docs/images/problem-list-dark.png)](docs/images/problem-list-dark.png) | [![代码编辑与语言选择](docs/images/code.png)](docs/images/code.png) |

| 后台题目编辑（Markdown + 公式） | 账号登录与注册 |
| :---: | :---: |
| [![题目限制与 Markdown 编辑器](docs/images/editor.png)](docs/images/editor.png) | [![登录页](docs/images/login.png)](docs/images/login.png) |

> 运维仪表盘、系统状态与隐藏测试文件管理界面截图见后端仓库 [HnieOJ-backend](https://github.com/haoran37/HnieOJ-backend#运维界面预览)。

## 快速开始

### 部署完整站点（推荐）

前端需要配套后端提供账号、题库、比赛和评测接口。如需在自己的服务器搭建完整站点，请直接参考 [HnieOJ Server 单机部署指南](https://github.com/haoran37/HnieOJ-backend/blob/master/docs/deployment.md)。

### 本地前端开发

先按 [后端快速开始](https://github.com/haoran37/HnieOJ-backend#快速开始) 启动本地 Go 服务（默认监听 `127.0.0.1:8080`），再准备 **Node.js 24**（兼容 `^20.19.0 || >=22.12.0`）与 **pnpm 10.28.2** 运行以下命令：

```sh
git clone https://github.com/haoran37/HnieOJ.git frontend
cd frontend
pnpm install --frozen-lockfile
pnpm dev
```

打开 Vite 输出的本地地址即可调试。开发服务器会自动将 `/api` 请求转发至 `127.0.0.1:8080`。执行 `pnpm build` 会并行运行类型检查与生产构建，生成 `dist/` 目录交给 Go 服务托管。

### 常用脚本

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` | 启动 Vite 开发服务器（含 `/api` 代理） |
| `pnpm build` | 并行执行 `vue-tsc` 类型检查与 `vite build` 生产构建 |
| `pnpm type-check` | 单独执行 TypeScript 类型检查 |
| `pnpm lint` | 运行 ESLint 并自动修复缓存内问题 |
| `pnpm lint:encoding` | 检查仓库文本文件 UTF-8 编码与无 BOM 规范 |
| `pnpm lint:all` | 依次执行 ESLint 与编码检查 |
| `node scripts/markdown-images-smoke.mjs` | 验证题面 Markdown 图片导入、尺寸与渲染 |

<details>
<summary>题面 Markdown 图片语法说明</summary>

在题面编辑器中粘贴、拖入或选择图片后，会自动显示压缩前后体积并插入 Markdown。默认宽度为 `100%` 且居中显示；如需调整宽度与对齐方式，可使用如下格式（保留编辑器生成的实际图片地址）：

```markdown
![示意图](/api/resources/123 "width=50% align=right")
```

- 宽度范围：`1%`–`100%` 或 `1px`–`4096px`
- 对齐方式：`left`、`center`、`right`

</details>

## 技术栈与目录结构

| 类别 | 技术选型 |
| --- | --- |
| 核心框架 | Vue 3.5 · TypeScript 5.9 · Vite 7 · pnpm 10 |
| UI 与主题 | Naive UI 2 · Less · `@vicons/ionicons5` · 离线字体栈 |
| 状态与路由 | Pinia 3 · Vue Router 4 · Vue I18n 11 · VueUse |
| 编辑器与排版 | CodeMirror 6 · `@kangc/v-md-editor` · KaTeX · highlight.js |
| 数据可视化 | ECharts 6 · `vue-echarts` |
| 质量与测试 | ESLint 9 · `vue-tsc` · Playwright Core（浏览器回归脚本） |

```text
frontend/
├── docs/images/       # README 展示截图
├── scripts/           # UTF-8 检查与 Playwright 端到端回归脚本
└── src/
    ├── assets/        # 静态资源（校徽 SVG 等）
    ├── components/    # 通用与业务公共组件（含后台分页器等）
    ├── composables/   # 前后台业务页面逻辑封装（oj / admin）
    ├── i18n/          # 国际化文案
    ├── layouts/       # 前台 OjLayout 与后台 AdminLayout
    ├── router/        # 路由定义与权限守卫
    ├── stores/        # Pinia 状态管理（会话、通知 SSE、主题等）
    ├── styles/        # 设计令牌 tokens.less、主题配置与全局样式
    ├── types/         # 类型声明
    ├── utils/         # API 请求封装、DTO 类型、工具函数
    └── views/         # 页面视图（oj / admin / auth / special / error）
```

## 相关仓库

| 仓库 | 职责 |
| --- | --- |
| [haoran37/HnieOJ](https://github.com/haoran37/HnieOJ) | 前端 Web 应用（当前仓库）：Vue 3 + TypeScript + Naive UI |
| [haoran37/HnieOJ-backend](https://github.com/haoran37/HnieOJ-backend) | 单机 Go 后端：静态托管、REST/SSE API、SQLite 与部署脚本 |
| [criyle/go-judge](https://github.com/criyle/go-judge) | 上游安全判题沙箱（通过 cgroup / namespace 隔离执行提交代码） |

## 路线图

- [x] 站内题库、训练题单与多维度检索
- [x] ACM / OI 竞赛引擎、封榜、比赛模式与专属比赛账号
- [x] 学院/年级/班级三级组织、班级作业与 `.xlsx` 成绩单导出
- [x] 公告、定向通知、SSE 实时提醒、讨论投票与成就证明审核
- [x] 浅色 / 暗色双主题自适应与离线静态资源体系
- [x] 用户评分（Rating）、贡献（Contribution）与题难校准后台
- [x] 站内赛后查重（JPlag）管理与人工复核工作流
- [ ] FPS / QDUOJ / Hydro 题包格式兼容与导入
- [ ] 第三方 OJ 账号绑定与远程评测

## 参与贡献与许可

欢迎[提交问题反馈](https://github.com/haoran37/HnieOJ/issues/new/choose)、阅读[贡献指南](CONTRIBUTING.md)参与开发，或通过[私密安全渠道](SECURITY.md)报告漏洞。

感谢[所有贡献者](https://github.com/haoran37/HnieOJ/graphs/contributors)和参与测试的师生，感谢 **ACMLabs-E313 / HNIEACM** 的长期支持，感谢 [KHG420](https://github.com/KHG420) 提交的早期业务接入方案。OpenAI Codex 参与了代码实现、回归测试和文档整理。

[MIT License](LICENSE) · © 2026 HaoRan Lyu
