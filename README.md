<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="PM Studio：把一句话需求变成可评审的 PRD、流程、字段和变更清单">
</p>

<p align="center">
  <strong>一句话需求，变成一套能评审、能交付、能回溯的文档。</strong><br>
  PRD · 流程 · 字段 · 变更，落在同一个 <code>.pm/features/&lt;PRD-id&gt;/</code> 文件夹里。
</p>

<p align="center">
  <a href="#安装">安装</a> ·
  <a href="#工作台可选">工作台</a> ·
  <a href="#目录">目录</a> ·
  <a href="CHANGELOG.md">更新日志</a> ·
  <a href="LICENSE">License</a>
</p>

## 它解决什么

写需求最费劲的不是“写”，而是每次都要重新对齐结构：

- **PRD 一人一个样**：固定八章骨架，章节不自由增删，评审时先看同一套东西。
- **流程和页面对不上**：`flows.json` 是唯一事实来源，功能点只引用自己流程内的连续节点。
- **写完就散**：PRD、流程、字段、变更在同一个文件夹，换会话、换人、换电脑都能接着做。

## 看一眼工作台

<p align="center">
  <img src="./assets/readme/workbench.png" width="100%" alt="PM Studio 工作台：左侧 PRD 库，中间 Demo，右侧可编辑流程图">
</p>

左边是 PRD 库，中间是 Demo，右边默认是「总览」：上面一条 L1 总流程，下面按功能分泳道放 L2 子流程。点总流程节点进入对应子流程；点子流程节点高亮左侧元素。

<p align="center">
  <img src="./assets/readme/flow-detail.png" width="360" alt="流程页：节点可拖动、连线、全屏，并可下载当前流程 Markdown">
</p>

流程页可以直接改：拖动节点、双击改名、从圆点拉线、Delete 删除、全屏查看；改动自动写回 `flows.json`。P 只挂在入口元素上，一个元素最多一个 P。

## 一个 skill，四个能力

仓库只发布一个 skill：`pm-studio`。四个能力是它内部的章节，不是四个要分别安装的 skill。

| 能力 | 产出 | 什么时候用 |
| --- | --- | --- |
| PRD | `prd.md` | 写需求文档、补章节、检查结构 |
| 流程 | `flows.json` | 画流程、调节点、标新增 / 改造 / 复用 |
| 字段 | `fields.json` | 整理字段、枚举、入参出参 |
| 变更 | `changes.md` | 出变更说明、影响范围、回归项 |

只做其中一项也可以：只要 PRD、只补流程、只整理字段、只出变更，不用跑完整条链路。

## 怎么工作

<p align="center">
  <img src="./assets/readme/workflow.svg" width="100%" alt="PM Studio 四步工作流：说需求、写 .pm 文件夹、工作台评审、导出交付">
</p>

1. **说一句需求**：功能名、改什么、给谁用、解决什么问题。
2. **写 `.pm` 文件夹**：`prd.md`、`flows.json`、`fields.json`、`changes.md` 落在同一个 `<PRD-id>` 目录。
3. **工作台评审**：左边 PRD 库，中间 Demo，右边流程 / 字段 / 变更。
4. **导出交付**：只导出一个合并 Markdown，包含 PRD、全部流程、字段和变更。

## 它保证什么

- PRD 固定八章，不增删章节、不跳号。
- 2.2 只画一张 L1 总流程；2.3 写 L2 子流程五段式清单，4.x.6 写该子流程的五段式表。
- L1 节点用 `subflow` 下钻 L2；右栏默认总览，点总流程节点进入对应子流程。
- P 只挂入口元素，一个元素最多一个 P；容器、表格、列表不挂 P。
- 功能点不能跨流程跳节点，允许与同一流程的相邻功能段共享首尾节点。
- 2.4 有需求追踪表：REQ → 功能段 → 流程 ID → flow 节点 → 页面锚点 → 验收场景 → 字段。
- 1.7.1 先做预调研；4.x.5 写「独立验收」三行，保证这条故事只做它自己也能演示。
- 没依据的内容标「待确认」，不虚构接口、数据、指标和权限规则。

## 安装

仓库里只有一个 skill：`pm-studio`。导入一次即可。

```bash
multica skill import \
  --url https://github.com/xuhao199747-code/pm-studio/tree/main/skills/pm-studio
```

也可以在 Multica 的 Skill 页面选择「从 GitHub 导入」，填同一个地址。导入后把 `pm-studio` 绑定给需要用的 Agent。

## 第一次使用

```text
用 pm-studio 给「示例功能」做一份 PRD，
流程写进 flows.json，字段整理到 fields.json。
```

换一个功能就换一个 `.pm/features/<PRD-id>/` 文件夹，不是换会话。

## 工作台（可选）

```bash
cd workbench
npm install
npm run dev
```

打开工作台的 Demo 地址，点页面右下角的「评」进入工作台。

- **左边**：分类 → PRD → 功能点；行尾 `⋯` 可以新建、重命名、删除、置顶。
- **中间**：Demo；点入口元素右上角的 P 回到对应子流程和步骤。
- **右边**：PRD / 流程 / 字段 / 变更。流程是可编辑画布，改动自动保存到 `flows.json`。
- **顶栏**：「下载 Markdown」只导出一个合并 MD，包含 PRD、全部流程、字段和变更。
- **只读评审**：`PM_READONLY=1 npm run dev`，隐藏编辑入口，P 和流程仍可查看。

工作台不是使用 skill 的前提。没有它，skill 仍然能写全部文档和 JSON。

注意：纯静态托管（`vite build` 后只传 `dist/`）还需要把 `.pm/` 数据和 Demo 一起打包，当前仓库没有内置这一步。

## 目录

```text
pm-studio/
├ README.md
├ CHANGELOG.md
├ LICENSE
├ assets/readme/              README 视觉资产
├ skills/
│ └ pm-studio/                唯一发布的 skill
│   ├ SKILL.md
│   ├ references/             PRD、流程、字段、变更说明
│   ├ templates/prd.template.md
│   └ schema/prd.schema.json
└ workbench/                  可选的本地工作台
```

## 边界

- 只写文档和 JSON，不生成业务代码，除非用户明确要求。
- 不做全量 PRD，只写本次功能涉及的范围。
- 不虚构接口、数据、指标、权限规则；没有依据就标「待确认」。
- 不替代原型工具。原型由你项目里的 Agent / 工具负责，`pm-studio` 负责把文档落到 `.pm/`。

## 更新

GitHub 是唯一真源，Multica 里的是副本。

```bash
multica skill list --output json          # 找到 pm-studio 的 id
multica skill refresh <skill-id>          # 从 GitHub 重新拉取
```

更新会保留 skill ID 和已绑定的 Agent，只替换内容。每次改动都写进 [`CHANGELOG.md`](CHANGELOG.md)。

## License

[MIT](LICENSE) © 2026 xuhao199747-code
