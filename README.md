# 产品工坊 · PM Studio

把一句自然语言需求，变成一套能评审、能交付、能回溯的文档：

```text
PRD 文件夹（一次迭代）
├ prd.md          需求文档（固定七章：流程总览 + 每个功能一段）
├ flows.json      多条功能流程（每条流程有唯一 FLOW ID）
├ fields.json     字段字典
└ changes.md      本次变更、影响范围、回归项
```

一次迭代一个 PRD 文件夹，不按会话、不按任务拆。一份 PRD 下可以挂多个功能，
每个功能对应一条流程，或流程内的一段连续节点。换电脑、换会话、换人，只要落到
同一个文件夹，就是继续做同一次迭代。

PRD 的流程写法是固定的：2.3 写流程总览（FLOW ID / 名称 / 所属功能 / 起点 / 终点），
4.x.6 只写这个功能在自己流程内的一段连续节点。一份 PRD 可以有多条流程，跨流程
依赖要显式写在 2.2。改流程时先改 `flows.json`，再同步 PRD。

写之前先做一次预调研（现有入口、组件、接口、参考、约束），写在 1.7.1；
每个 4.x.5 还要写「独立验收」三行，保证这条故事只做它自己也能演示和验收。

工作台右栏的流程是可编辑画布：一份 PRD 有多条流程时只看「当前功能所属的那条完整
流程」，可拖动、连线、改名、删除、全屏；流程页能单独导出这一条流程的 Markdown，
顶栏能导出整份 PRD 合并版或完整交付包。

## 安装到 Multica

仓库里只有一个 skill：`pm-studio`。导入一次即可。

命令行：

```bash
multica skill import \
  --url https://github.com/xuhao199747-code/pm-studio/tree/main/skills/pm-studio
```

或者在 Multica 的 Skill 页面选择「从 GitHub 导入」，填：

```text
https://github.com/xuhao199747-code/pm-studio/tree/main/skills/pm-studio
```

导入后把 `pm-studio` 绑定给需要用的 Agent。

## 一个入口 skill，Agent 怎么用

仓库只发布 `pm-studio` 一个 skill。真实项目里控制原型、写文档的 Agent，提示词
只需要引用它，不用分别记住 PRD、流程、字段、变更这些子能力：

```text
加载 pm-studio skill，先读「能力导航」，再按用户这次要的东西选对应模块。
```

`SKILL.md` 的「能力导航」会告诉 Agent：

- 用户要 PRD、流程、字段、变更时，分别读哪份 `references/*.md`；
- 每项能力产出哪个文件、写到哪个文件夹；
- 只做其中一项时，不必跑完整条链路。

所以外部 Agent 只认识 `pm-studio` 就够了，内部模块由它自己按需读取。原型、UI 这类
本 skill 不负责的能力，仍由调用方在提示词里点名对应 skill 或工具，避免让文档 skill
猜实现工具。

## 怎么更新

GitHub 是唯一真源，Multica 里的是副本。

```text
改本地仓库
  → git commit
  → git push
  → Multica Skill 列表点「更新」
```

命令行更新：

```bash
multica skill list --output json          # 找到 pm-studio 的 id
multica skill refresh <skill-id>          # 从 GitHub 重新拉取
```

更新会保留 skill ID 和已绑定的 Agent，只替换内容。每次改动都写进
[`CHANGELOG.md`](CHANGELOG.md)，需要回退时按 commit 回。

不要只在 Multica 里改内容。那样 GitHub 没有记录，下次点更新会被覆盖。

## 用在哪里

任意项目都能用。默认在当前项目根目录建 `.pm/`：

```text
<项目根>/.pm/features/<PRD-id>/
```

不需要数据库、不需要安装依赖、不需要改业务代码。skill 只读写 Markdown 和 JSON。

## 本地编辑 / 云端只读

评审是所有环境都有的模式；编辑只在能写 `.pm/` 文件时出现。

```bash
# 本地：可编辑
npm run dev

# 云端：只读评审，隐藏编辑入口，保存接口返回 403
PM_READONLY=1 npm run dev
```

只读模式下 P、流程步骤照常显示，Demo 可以正常点击；PRD 和元素关联不能改。

注意：纯静态托管（`vite build` 后只传 `dist/`）还需要把 `.pm/` 数据和 Demo 一起打包，当前仓库没有内置这一步。

常用说法：

| 你说 | 它做 |
| --- | --- |
| 「给 XX 做需求：……」 | 建文件夹，PRD → 流程 → 字段 → 变更，全跑 |
| 「只要 PRD」 | 只写 `prd.md` |
| 「补一下流程」 | 只更新 `flows.json` |
| 「整理字段」 | 只更新 `fields.json` |
| 「这次改了什么，交付给研发」 | 更新 `changes.md` |

## 工作台（可选）

`workbench/` 是一个本地 React 小应用，用来把 `.pm` 里的文档和 Demo 放在同一屏：

```bash
cd workbench
npm install
npm run dev
```

打开 `http://127.0.0.1:5179/tickets`，右下角点「评」进入工作台。

工作台不是使用 skill 的前提。没有它，skill 仍然能写全部文档和 JSON；有它，才能改
PRD、在画布上改流程、看单条流程并在「编辑 / 评审」之间切换。

流程页的行为：

- 右栏只显示当前功能所属的那条完整流程，功能段高亮，不把整份 PRD 的所有流程堆在一起；
- 编辑模式下可拖动节点、双击改名、从圆点拉线、Delete 删除，自动写回 `flows.json`；
- 右上角「全屏」只放大流程画布；
- 「下载流程 .md」导出当前流程（Mermaid + 步骤表 + 连线表）；
- 顶栏「下载 Markdown」导出整份 PRD 合并版，「下载交付包」导出压缩包。

工作台的详细用法见 [`workbench/怎么用.md`](workbench/怎么用.md)。

## 目录

```text
pm-studio/
├ README.md
├ CHANGELOG.md
├ skills/
│ └ pm-studio/
│   ├ SKILL.md                 总入口
│   ├ references/
│   │ ├ prd.md                 PRD 模块
│   │ ├ prd/                   分析、编写、检查、输出细则
│   │ ├ flow.md                流程模块
│   │ ├ fields.md              字段模块
│   │ └ changes.md             变更模块
│   ├ templates/prd.template.md
│   └ schema/prd.schema.json
└ workbench/                   可选的本地工作台
```

## 版本

当前 `2.1.0`。变更记录见 [`CHANGELOG.md`](CHANGELOG.md)。
