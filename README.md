<div align="center">

# HnieOJ

**面向高校程序设计课程、算法训练与校内竞赛的在线评测平台**

<p>
  <a href="https://github.com/haoran37/HnieOJ/actions/workflows/ci.yml"><img src="https://github.com/haoran37/HnieOJ/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <img src="https://img.shields.io/badge/0.x-in_development-e5a12b" alt="0.x 开发中">
  <img src="https://img.shields.io/badge/Vue-3-42b883" alt="Vue 3">
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6" alt="TypeScript 5">
  <img src="https://img.shields.io/badge/Naive_UI-2-18a058" alt="Naive UI 2">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-3977c3" alt="MIT"></a>
</p>

[界面预览](#界面预览) · [快速开始](#快速开始) · [后端与部署](https://github.com/haoran37/HnieOJ-backend) · [参与贡献](CONTRIBUTING.md)

</div>

![HnieOJ 题面，包含题目描述、样例与提交入口](docs/images/problem.png)

从第一次提交 A + B，到一场有封榜和重判的校赛，学生、教师和出题人可以在同一个站点完成练习、教学和比赛。

| 我想做什么 | 在 HnieOJ 中 |
| --- | --- |
| 练习一道题 | 按标签、难度或题面检索，阅读公式和样例，在线写代码或上传源码，跟踪每次提交 |
| 组织一门课 | 按学院、年级与班级组织学生，发布作业，查看每题得分，导出成绩单 |
| 举办一场比赛 | 选择 ACM 或 OI 规则，配置个人赛或组队赛，管理报名、比赛账号、封榜与重判 |
| 维护题库 | 用 Markdown 编写题面，粘贴图片并调整宽度与对齐，批量导入配对测试文件 |

> 当前处于 **0.x 开发阶段**，尚未正式发布。用户评分与贡献机制仍在设计中，页面上的相关数值暂不作为评价依据。

## 界面预览

| 在线编程 | 编辑题目 |
| :---: | :---: |
| [![代码编辑与语言选择](docs/images/code.png)](docs/images/code.png) | [![题目限制与 Markdown 编辑器](docs/images/editor.png)](docs/images/editor.png) |

<details>
<summary>查看登录页</summary>

![登录页](docs/images/login.png)

</details>

## 快速开始

**想在自己的服务器搭建完整站点？** 请从[单机部署指南](https://github.com/haoran37/HnieOJ-backend/blob/master/docs/deployment.md)开始。前端需要后端提供账号、题库和评测接口。

**想在本地修改界面？** 先启动[配套后端](https://github.com/haoran37/HnieOJ-backend#快速开始)，再使用 Node.js 24 与 pnpm 10.28.2 运行以下命令。

```sh
git clone https://github.com/haoran37/HnieOJ.git frontend
cd frontend
pnpm install --frozen-lockfile
pnpm dev
```

打开 Vite 输出的本地地址。开发服务器将 `/api` 转发到 `127.0.0.1:8080`。执行 `pnpm build` 会检查类型并生成 `dist/`，将其内容交给 Go 服务托管即可。

### 在题面中插入图片

粘贴、拖入或选择图片后，编辑器会显示压缩前后的大小并自动插入 Markdown。默认宽度为 100%，居中显示。下面的写法可以让图片占正文的一半并靠右。

```markdown
![示意图](/api/resources/123 "width=50% align=right")
```

宽度可写成 `1%` 至 `100%` 或 `1px` 至 `4096px`，对齐支持 `left`、`center`、`right`。保留编辑器生成的实际图片地址。

## 贡献与许可

欢迎[报告问题](https://github.com/haoran37/HnieOJ/issues/new/choose)、[参与开发](CONTRIBUTING.md)或[私密反馈安全问题](SECURITY.md)。

感谢[所有贡献者](https://github.com/haoran37/HnieOJ/graphs/contributors)和参与测试的师生。感谢 [KHG420](https://github.com/KHG420) 提交的早期业务接入方案。OpenAI Codex 参与了代码实现、回归测试和文档整理。

[MIT License](LICENSE) · © 2026 HaoRan Lyu
