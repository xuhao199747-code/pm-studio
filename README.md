# 产品工坊 · PM Studio

把一句自然语言需求，变成一套能评审、能交付、能回溯的文档：

```text
功能文件夹
├ prd.md          需求文档（固定七章：一条主流程 + 功能段）
├ flow.json       功能流程（唯一的 nodes / edges）
├ fields.json     字段字典
├ changes.md      本次变更、影响范围、回归项
└ annotations.json 可选：页面元素说明
```

一个功能一个文件夹，不按会话、不按任务拆。换电脑、换会话、换人，只要落到同一个
文件夹，就是继续做同一个功能。

PRD 的流程写法是固定的：2.3 只写一条主流程，4.x.6 只写这个功能点在主流程上的
一段连续节点。功能点不是第二条流程，改流程时先改 `flow.json`，再同步 PRD。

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
<项目根>/.pm/features/<功能id>/
```

不需要数据库、不需要安装依赖、不需要改业务代码。skill 只读写 Markdown 和 JSON。

常用说法：

| 你说 | 它做 |
| --- | --- |
| 「给 XX 做需求：……」 | 建文件夹，PRD → 流程 → 字段 → 变更，全跑 |
| 「只要 PRD」 | 只写 `prd.md` |
| 「补一下流程」 | 只更新 `flow.json` |
| 「整理字段」 | 只更新 `fields.json` |
| 「这次改了什么，交付给研发」 | 更新 `changes.md` |
| 「这个地方加个说明」 | 写 `annotations.json`（可选） |

## 工作台（可选）

`workbench/` 是一个本地 React 小应用，用来把 `.pm` 里的文档和 Demo 放在同一屏：

```bash
cd workbench
npm install
npm run dev
```

打开 `http://127.0.0.1:5179/tickets`，右下角点「评」进入工作台。

工作台不是使用 skill 的前提。没有它，skill 仍然能写全部文档和 JSON；有它，才能点
页面元素写说明、在「编辑 / 评审」之间切换。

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
│   │ ├ changes.md             变更模块
│   │ └ annotation.md          标注模块
│   ├ templates/prd.template.md
│   └ schema/prd.schema.json
└ workbench/                   可选的本地工作台
```

## 版本

当前 `1.1.0`。变更记录见 [`CHANGELOG.md`](CHANGELOG.md)。
