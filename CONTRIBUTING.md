# 参与 HnieOJ 开发

欢迎提交可复现的问题、用例、界面与文档改进。新功能先在 [Issues](https://github.com/haoran37/HnieOJ/issues) 说明谁会使用、当前如何操作以及希望改善什么。安全问题请走[私密反馈](SECURITY.md)。

## 从本地开始

从 `main` 新建主题分支。按 [README](README.md) 启动开发环境，用独立数据目录和虚构账号验证。每个 PR 聚焦一项变更，跨仓库变更请相互链接并说明部署顺序。

```sh
pnpm install --frozen-lockfile
pnpm lint:encoding
pnpm exec eslint . --quiet
pnpm build
node scripts/markdown-images-smoke.mjs
```

浏览器测试需要 Chromium 或 Edge。可用 `OJ_BROWSER_EXE` 指定可执行文件。Markdown 专项脚本会自己启动 Vite。其余 `scripts/*-smoke.cjs` 可能写入或删除数据，须逐个使用新建的本地后端，确保测试端口未映射到在用站点。常用测试账号为初始管理员，密码 `test-only-123`，注册策略为 `open`，仅限隔离环境。

修改界面时请检查窄屏、深色模式和键盘操作，并附脱敏截图。接口变化请同时更新相关类型与失败状态。

## 0.x 维护清单

- 评分与贡献体系（v25）已接入。若改动排行榜或评分展示，请分别说明旧榜回退态、新榜已启用、访客、已登录用户和没有记录时的行为。
- 定期运行 `pnpm audit --prod`。当前 Markdown 编辑器的间接依赖仍有告警，重点跟踪 `markdown-it`、`linkify-it` 和旧版 VuePress 工具链。升级时分别检查浏览器实际引入的代码和构建工具，验证公式、代码块、外链、图片预览和历史题面。请勿只为消除告警而强制覆盖不兼容的主版本。
- 旧版页面接入工作见 [#15](https://github.com/haoran37/HnieOJ/pull/15)。回归收藏、榜单与资料切换时，关注慢请求返回后覆盖新状态的问题。

## 提交与版本

在 PR 中写明用户可见变化、测试结果和未覆盖的边界。提交请勿包含构建产物、数据库、凭据或真实用户数据。提交贡献即同意按本仓库 MIT 许可证提供相应代码。

普通分支推送和 PR 不会发布。只有维护者明确决定发版并推送 `vX.Y.Z` 标签后，CI 才会将已验证的压缩包、SHA-256 清单和自动生成的说明上传至 GitHub Release。`vX.Y.Z-rc.1` 等预览标签生成预发布版本。前后端分别构建，发布时应使用同一版本号。
