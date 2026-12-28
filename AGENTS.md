# 前端协作说明

本目录是 HnieOJ 的正式前端仓库。优化前先读本文件、`README.md`、`backend/MIGRATION.md` 和 `backend/README.md`；不要用 `reference/vue` 覆盖当前实现，那里只是旧版行为对照。

## 必须保持的契约

- 保持现有路由路径、页面布局和角色入口。用户端与后台共用同源 `/api`，写请求带 `X-OJ-Request: 1`，会话 Cookie 为 `oj_session`。
- API 字段以 `src/utils/dto.ts` 和后端处理函数为准。尤其是活动编辑字段、分页返回 `{ rows, total }`、比赛报名取消规则、通知送达/撤回、成就证明与审核状态。
- 保留离线可用性：不要重新引入 Google Fonts 或外部默认头像。
- `student1` 等角色和学生/教师/助教权限边界已验收；第三方 OJ 绑定按钮保持停用，旧 Java 数据库实际迁移和第三方 OJ 不在当前范围。
- 前端以 `main` 为基线，后端以 `master` 为基线。请在主题分支分批提交，获得明确授权后再推送。不要改写后端仓库中的迁移历史。

## 目录入口

- `src/router/routers.ts`：前台、个人中心和后台路由。
- `src/layouts/`：`OjLayout`、`AdminLayout`；`src/views/oj`、`src/views/admin`：页面。
- `src/composables/oj` 与 `src/composables/admin`：各业务页的数据装配和操作。
- `src/utils/api.ts`：请求、分页、下载和提示；`src/utils/dto.ts`：接口类型。
- `scripts/*.cjs`：浏览器回归；`scripts/check-utf8.mjs`：编码检查。

## 本地检查

在 `frontend` 目录执行：

```sh
pnpm type-check
pnpm exec eslint src --quiet
pnpm lint:encoding
pnpm build
```

浏览器回归需要先在相邻 `backend` 目录用全新数据库启动 Go 服务，监听 `127.0.0.1:8080`，设置 `OJ_ADMIN_PASSWORD=test-only-123`、`OJ_REGISTRATION=open`。不要指向正式或验收数据。`playwright-core` 已是开发依赖；默认使用本机 Edge，可用 `OJ_BROWSER_EXE` 指定其他 Chromium 可执行文件。

```powershell
# 后端已在 8080 运行新库后
node scripts/usage-completeness-smoke.cjs
node scripts/business-smoke.cjs
node scripts/contest-team-smoke.cjs
node scripts/public-content-smoke.cjs
```

完整回归脚本清单见 `scripts`。`usage-completeness-smoke.cjs` 专门覆盖置顶公告/新闻编辑、通知撤回、赛前取消报名、成就证明与打回原因展示。

## 全局 UI/UX 与样式约束（跨会话必须遵守）

- **视觉基调与圆角**：保持克制、紧凑的小圆角体系（`3px / 4px / 6px / 8px`，定义在 `src/styles/tokens.less`），避免满屏大圆角或过度胶囊化；所有配色优先使用 `--oj-*` 主题变量，同时兼顾浅色与暗色模式对比度。浅色模式全局页面底色统一采用暖纸白 `#F7F7F5`（定义于 `src/styles/tokens.less` 的 `--oj-bg-page` 与 `src/styles/theme.ts` 的 `common.bodyColor`）。
- **字体与字号体系**：严格离线可用，使用适配 Windows ClearType 的原生中文字体栈 + `Lato` + `Fira Code`（禁止外部字体/外部默认头像）。全局基础字号在 `src/styles/theme.ts` 与 `src/styles/layout.less` 统一控制；Naive UI 小号 `Tag` 保持 `heightSmall: 24px`、`fontSizeSmall: 12.5px`，防止标签内文字垂直偏移。
- **详情页 Markdown 容器与卡片边距规范（沿用原仓库）**：正文 `<v-md-preview>` 内统一清零默认内边距（`:deep(.github-markdown-body) { padding: 0 !important; }`），由外层无边框小圆角 `<n-card :bordered="false">`（`border: none; box-shadow: none; border-radius: 4px`）提供 `20px 24px`（上下 `20px`、左右 `24px`）内边距；位于带 Tab 栏的底部主卡片（`.content-wrapper`）内时，底部主卡片保持 `padding: 0 20px 20px 20px`（左右与底部外边距各 `20px`），保持与原仓库一致的留白宽度。**显式豁免**：强制确认公告弹窗（`RequiredAnnouncement.vue`）允许收窄 Markdown 正文与底部弹窗的边距，并将按钮右对齐且文案统一为「确认」。
- **分页器常驻与零抖动规范（全局强制）**：
  - **筛选与请求顺序**：筛选、排序或每页条数变化时回到第 1 页。输入即搜应防抖，回车和清空立即生效；连续请求只采纳最新条件对应的结果，避免旧响应覆盖新列表。
  - 分页器必须常驻显示，即使当前 `pageSize` 恰好展示完所有数据也不得隐藏（防止切换每页条数后无法切回或界面塌缩）。
  - **切页加载不闪动**：分页列表请求数据期间必须保留上一页内容与 `total`（例如 `useData(..., undefined, { keepPrevious: true })`），禁止在 loading 期间先清空列表导致空状态撑高/塌缩和页码按钮闪烁。
  - **按页数精准锁高、单页不留空行**：仅当 `total > pageSize`（存在多页切换）时，通过 `.oj-paginated-shell` / `.oj-paginated-body` / `.oj-pagination-footer` 将内容区锁定为满页高度以防翻页抖动；当 `total <= pageSize`（当前已显示全部数据）时，不应为了凑满 `pageSize` 留下下方空行，继续调大 `pageSize` 时容器高度也应保持不变。
- **对齐与交互微细节**：
  - 标签、标题、竖线等同行元素使用 Flex 精确居中对齐；分隔竖线使用 CSS 几何元素（如 `1px × 13px`），避免用字符 `|` 产生跨字体基线偏下。
  - 悬浮时若发生字重变化（如常规变加粗），需预留宽度或避免造成相邻元素横向位移。
  - 复制按钮若已提供原地状态反馈（如按钮切换为「已复制」），应调用静默复制（`copyToClipboard(text, '')`），避免同时弹出顶部全局成功提示造成重复干扰。
- **列表标签低视觉权重与确定排序规范**：列表与筛选区中的算法/分类标签采用统一低视觉权重中性样式（`var(--oj-bg-muted)` 浅底 + `var(--oj-border-color)` 细边框 + `var(--oj-text-secondary)` 文字，自动适配浅/暗双模式），避免高饱和随机彩虹色与主标题、难度/状态徽章争夺焦点；同行标签从左到右按确定规则排序（视觉宽度短优先 + `zh-CN` 字典序），超出展示上限时折叠为 `+N` 悬浮提示以保持行高整齐。
- **语义徽章双模式对比度规范**：难度等语义徽章配色统一通过 `src/styles/tokens.less` 的 CSS 变量（如 `--oj-diff-*`）同时定义浅色与暗色两套高对比度色值，避免在工具函数中硬编码浅色深字色导致暗色模式可读性下降；在 Vue `<style scoped lang="less">` 中编写暗色模式覆盖时，必须使用 `html[data-theme='dark'] { .cls { ... } }` 嵌套写法，**禁止**使用 `:global(html[data-theme='dark']) .cls`（否则编译器会剥离后续选择器并输出裸 `html[data-theme=dark]` 样式导致整页污染）。
- **ECharts 双模式清晰度与空态/单点规范**：日历热力图必须为 `calendar.itemStyle.color` 显式配置浅/暗双模式默认空值色（避免暗色模式下未活跃日期退化为刺眼纯白方块）；折线图在稀疏或单数据点时必须保持数据点符号可见（如 `showSymbol: list.length <= 24`）并为整数指标设置 `yAxis.minInterval: 1`；所有图表的 `tooltip` 与可滚动图例（`legend.type: 'scroll'`）均须适配浅/暗双模式底色、边框与文字并开启 `confine: true`；空数据集直接渲染轻量 `<n-empty>`，避免留出空白画布。
- **比赛排行榜 `ContestScoreboard`**：沿用原仓库经典 ACM 榜单样式（`border-collapse` 细网格表、经典实心状态色 `#008000 / #43cd80 / #ff0000 / #ffcc00`、`#e6f7ff` / `#1890ff` 本人高亮行、常规字体）；同时保留搜索自动重置 `page = 1`、常驻分页器及 `myRankKey` 团队高亮。游客在所有比赛开赛后仅允许只读查看榜单（隐藏导出按钮与赛题链接，动态隐藏 Tab 时须为 `<n-tabs>` 加状态 `key` 避免指示条错位）。
- **比赛模式与配置表单规范**：比赛模式开启时，非管理员头部仅保留比赛聚焦入口且用户下拉仅保留「退出登录」，隐藏退队等前期交互；未开始/已结束统一重定向至 `/contest-mode`（结束态仅提供「查看榜单」且保持 `/login` 供管理员登录退出模式）。竞赛权限仅保留三种互斥模式（`register / password / private`），其中团队赛仅支持 `private` 且使用本场专属队伍账号（`users.contest_id > 0`，依托比赛存在、赛前可登录看倒计时/说明、赛后自动失效，登录后强制进入账号级弱化比赛模式）；不再保留独立「比赛队伍管理」菜单与自主组队。正常非比赛模式下启用统一 SSE 实时通知（`notificationStore.ts` + `/api/me/notifications/stream`）及顶栏头像/下拉红点徽章（在线收到新消息时于顶部 `message` 简要提示并附跳转链接），比赛模式与受限比赛账号下自动停用 SSE 与红点。后台复杂配置页（如比赛新建/编辑）按管理员心智拆分为编号卡片（先选「赛制与榜单」再配置「参赛权限与安全控制」），新建页自动暂存 `localStorage` 草稿（不存明文口令）并支持待创建账号随「保存比赛」原子落库后弹出分发单，编辑页做未保存离开确认；后台列表标签与前台一致采用低视觉权重中性样式与确定排序，题目自定义题号默认按 `A → Z → AA` 自动递增且保留可编辑。
- **单选按钮组分隔线与讨论开关规范**：全局 `src/styles/layout.less` 修复 `.n-radio-group--button-group` 分隔线（`.n-radio-group__splitor`）被相邻按钮 `state-border` 遮挡问题（容器 `inline-flex`，分隔线 `position: relative; z-index: 2`，激活态 `z-index: 3`）。Naive UI `<n-avatar>` 在存在默认文字插槽时会跳过渲染 `<img>`，有头像地址时必须使用 `v-if`/`v-else` 分支渲染 `:src` 与首字母回退。新闻模块已下线，全站统一使用公告（`/announcements` 与 `/announcements/:id`，保留 `/news` 兼容重定向）。讨论区由 `discussEnabled` 与 `discussPostingEnabled` 双开关控制：关闭讨论时隐藏导航、首页卡片、个人中心页签（更新 `<n-tabs :key>`）与题面相关讨论面板且不发讨论请求；只读模式下隐藏普通用户的发帖、回答、评论与投票入口。
- **受限错误态与文件下载规范**：详情页、题面页及后台编辑页在 `403 / 404` 或访问受限（IP 拒绝、未报名、草稿不可见）时，须用 `<n-result>` 替换整个内容区并给出明确原因与返回入口，禁止停留在“加载中…”占位、空默认值（如空 `P` / `0ms/0KB`）或可点击的提交/保存按钮；二进制导出（如 `.xlsx / .csv`）优先使用 `fetch`（带 `X-OJ-Request: 1`）+ `downloadBlob` 触发内存下载，便于统一捕获 JSON 错误提示并避免明文 HTTP 下直接导航下载被浏览器拦截（生产环境仍建议启用 HTTPS）。
- **角色隐式数据域与筛选条规范**：面向班级的数据列表（如作业模块）按角色隐式收敛查询范围——未登录游客展示登录引导且不发业务请求；学生仅隐式匹配本人行政班级（前端隐藏学院/年级/班级级联，展示「我的班级」摘要并保留状态/任课教师/关键词）；教师/助教基于 `GET /api/me/classes` 收敛为单个「负责/关联班级」下拉（兼容跨学院跨年级带班）；仅管理员及以上保留全局 `学院 → 年级 → 行政班级 → 任课教师` 级联筛选。后端列表接口须强制按角色校验数据域，禁止通过URL参数越权查看其他班级记录。
- **`NDataTable` 悬浮提示与班级级联懒加载规范**：开启 `ellipsis: { tooltip: true }` 的表格列**禁止**在 `render` 内联写 `color`（Naive UI 会将节点克隆进暗色悬浮气泡，导致深色字色覆盖白色气泡文字而不可读），应返回纯文本或无色类名节点并用列 `className` 在表格单元格选择器内着色；行政班级筛选统一采用「学院 → 年级 → 行政班级」分步懒加载级联（通过 `/api/classes`、`/api/me/classes` 或 `/api/admin/teaching-classes` 的 `?view=colleges / grades / classes` 按需请求，未选上级时下级保持禁用且不发请求，并开启 `:consistent-menu-width="false"` 避免长学院名截断）；列表接口直接返回 `classNames` 以避免页面初始化预拉取全量班级目录。
- **题目 Display ID 规范**：`problems.id` 本身即为全站唯一的规范 Display ID（本站题使用 `P1001` 等前缀编号，外部平台题使用 `H1000`、`CF1A` 等各自前缀编号，竞赛内题号 `A / B / C` 存放在 `items.display_id`）；前端所有列表、详情、选题器、检索与跳转均须**原样展示和传递 `id`**，禁止硬编码拼 `P` 前缀或静默剥离 `P` 前缀。
- **比赛账号身份与类型标签规范**：后台用户列表与筛选统一区分三类账号——**个人账号**（站内正常注册，`accountType='personal'` 且 `contestId=0`）、**个人比赛**（`accountType='personal'` 且 `contestId>0`）、**团队比赛**（`accountType='team'`）；比赛专属账号的登录账号（`users.username`）统一由后端按 `cp{contestId}_{随机码}` / `ct{contestId}_{随机码}` 自动随机生成并保证全站唯一，业务表统一引用整型 `users.id`，创建/批量生成/Excel 导入仅配置本场内唯一的显示名称（`users.name`），严禁要求管理员手填或用固定前缀拼登录账号。
- **用户身份展示与标签命名规范（全局统一）**：前台用户主展示位（顶部导航栏 `TopNavi`、主页 `UserSidePanel` 头像下方、个人中心头部头像下方、评测状态 `Name` 列）统一显示用户姓名（`name`，缺省回退 `username`）；学号/登录账号（`username`）统一标注为「学号 / `SID`」；系统自增数字主键（`id`）统一标注为 `UID`（路由 `/user/:uid` 仍绑定 `id`，状态筛选 `/status?user=` 仍传递 `username`）。
- **后台管理系统统一规范（`AdminLayout` / `src/views/admin/*`）**：
  - **列表页与零抖动分页**：管理卡片统一使用 `<n-card :bordered="false" title="...">` + `#header-extra` 放置主操作；表格统一 `size="small"`（禁止各页单独覆写 `.n-data-table { font-size: 13px }`），行操作按钮统一 `size="tiny" secondary`；分页统一移除表格内置 `:pagination`，使用 `.oj-paginated-shell` > `.oj-paginated-body`（经 `src/utils/adminUi.ts` 的 `calcTableMinHeight(total, pageSize)` 仅在 `total > pageSize` 时锁高）+ `<AdminPagination>`（`src/components/admin/AdminPagination.vue`）；手动分页请求须加递增请求序号防止旧响应覆盖。
  - **角色展示与链接配色**：后台顶栏与所有用户/权限表格统一调用 `src/utils/adminUi.ts` 的 `getRoleLabel` / `getRoleTagType`（超管 `error` / 管理员 `warning` / 教师 `info` / 助教 `success` / 学生 `default`）；ID 与标题链接统一使用 `.oj-link`（数字/编号配 `.oj-mono.oj-tabular`），禁止硬编码 `#007BFF / #2080f0 / #999 / #eee / #fff`。
  - **复杂新建/编辑页统一范式**：题目、题单、比赛、作业的新建与编辑复用同一表单组件，配备粘性 `.top-action-bar`（返回列表 + 标题 + 编辑态前台预览 + 保存）、编号卡片分区、编辑加载 `403 / 404` 替换 `<n-result>` 以及 `onBeforeRouteLeave` 的 Naive UI `dialog.warning` 未保存离开拦截（避免原生 `window.confirm`）。
  - **弹窗与安全下载**：弹窗统一设置响应式最大宽度（如 `width: min(640px, 92vw)`）且主次操作按钮置于 `<template #footer>` 右对齐；模板与测试数据下载统一调用 `downloadFromApi`（`fetch` 带 `X-OJ-Request: 1` + `downloadBlob`），需保留链接语义的控件使用 `tag="a" :href="..." @click.prevent="..."`。
- **已定型区域与历史视觉约定（非当前任务范围勿破坏）**：
  - **导航栏 `TopNavi`**：宽敞间距（`padding: 0 5%`）+ 底部下划线激活态。
  - **主页（已验收定型）**：65% / 35% 双栏（`HomePage/index.vue`）；`AnnouncementCard`（标题不加粗、按 `pageSize` 锁高零抖动分页）；`RankListTable` / `Top 评分` / `Top 贡献` / `RankPage`（保留当前无竖线表格外框，行高与行内元素沿用原仓库常规无 `oj-mono` 字体样式，Top 榜纯数字 1–10 无底色）；`UserSidePanel`（左统计链接右大头像，头像下方显示姓名，评分/贡献使用 `22px` 深色实心图标区分卡片线框图标）；`ContestItem`（带色边框与浅底头、`24px` 对齐状态标签、结束态中性灰双模式配色、低权重中性有序去重标签）；`UserSearchBox`（输入框左对齐 `186px`，查询按钮右下角）；`DiscussionItem`（题目编号默认不加粗、悬浮加粗，与标签间使用居中灰色竖线）。
  - **评测状态 `StatusList`**：保持 HDU 风格纯彩色加粗文字（不用胶囊标签；颜色由 `tokens.less` 的 `--oj-status-*` 双模式变量提供，浅色保持原值：`Accepted` 红 `#d03050`、WA/TLE/MLE 等绿 `#18a058`、CE/RE/SE 蓝 `#2080f0`、等待/评测中灰 `#909399`，暗色高对比度提亮）；采用 `SID / Name` 紧凑单行不换行表格列宽，状态筛选下拉留足宽度防省略。
  - **讨论版 `DiscussList`**：保留左侧 `6px` 蓝条 + 右侧主题总数与今日新增的页头。
  - **公告详情 `AnnouncementDetail`**：居中最大宽度 `1100px` + 左侧 `6px` 蓝色竖线。

## 跨会话全局约束同步协议

当项目拆分为多个独立会话按模块优化时，每个会话都必须遵守：

1. **会话启动**：先读取本文件 `frontend/AGENTS.md`，将其视为当前最新的全局契约与样式基线。
2. **新增全局约束的沉淀**：若本会话中用户提出了具备**跨页面复用价值**的新规则（例如交互防抖动、表单对齐标准、统一空状态、表格列宽规范等），在完成代码修改后，**同步提炼为简洁条目写入本文件的「全局 UI/UX 与样式约束」章节**（去重合并、不堆砌流水账、不写入任何密码/密钥），随本会话提交一并落盘。页面局部一次性样式微调无需写入。
3. **修改边界**：尽量只改动本会话负责模块的文件；若确需改动全局公共文件（`theme.ts`、`layout.less`、`tokens.less` 等），须检查不破坏已定型页面（特别是主页与回归用例选择器）。

## 临时服务器同步部署规范

有预览部署授权时，使用本次会话提供的目标和连接方式。发布前执行类型检查、全仓 ESLint、UTF-8 检查与生产构建。核对在用版本，备份后原子切换静态文件，验证首页、资源与健康接口，清理临时上传包。不要提交服务器地址、登录凭据、测试数据或构建产物。
