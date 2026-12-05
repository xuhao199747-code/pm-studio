---
name: pm-studio
description: >
  产品工坊：把一个功能需求整理成结构一致的 PRD、功能流程、字段字典和变更清单，
  并可在真实 Demo 上做元素级说明。适用于写 PRD、补流程、整理字段、出变更说明、
  继续修改已有功能，或要求「一句话把需求文档补齐」的场景。
triggers:
  - 给某个功能做需求 / 一条龙出文档
  - 写 PRD / 需求文档 / 产品方案
  - 画功能流程 / 补流程步骤 / 标新增改造复用
  - 整理字段 / 字段字典 / 枚举 / 入参出参
  - 整理本次变更 / 出变更说明 / 交付研发
  - 给页面元素加说明 / 点着元素说这里要改什么
  - 继续上次那个功能，改一处并同步文档
---

# 产品工坊（PM Studio）

## 来源与更新

- 仓库：https://github.com/xuhao199747-code/pm-studio
- 本 skill 在仓库中的路径：`skills/pm-studio`
- 当前版本：`1.0.0`（变更记录见仓库根目录 `CHANGELOG.md`）
- 安装：

```bash
multica skill import \
  --url https://github.com/xuhao199747-code/pm-studio/tree/main/skills/pm-studio
```

- 更新：在 Multica 的 Skill 列表里点「更新」，或执行

```bash
multica skill refresh <skill-id>
```

Multica 会从上面的 GitHub 地址重新拉取，skill ID 和已绑定的 Agent 都保留。

维护时不要只改 Multica 里的副本。正确顺序是：改本地仓库 → 提交 → 推送 GitHub →
在 Multica 点更新。这样每次更新都有 Git 记录，也能回退。

## 一、定位

用户用一句自然语言描述一个功能，本 skill 负责把它落到同一个功能文件夹里：

```text
建功能文件夹
  → 写 prd.md
  → 写 flow.json
  → 写 fields.json
  → 写 changes.md
  → 自检并告诉用户去哪看
```

五个能力都在本 skill 内部，按需读取对应说明，不要求用户分别安装：

| 能力 | 说明文件 | 什么时候读 |
| --- | --- | --- |
| PRD | `references/prd.md` | 写需求文档、补章节、检查结构 |
| 流程 | `references/flow.md` | 画流程、调节点、标新增/改造/复用 |
| 字段 | `references/fields.md` | 整理字段、枚举、入参出参 |
| 变更 | `references/changes.md` | 出变更说明、影响范围、回归项 |
| 标注 | `references/annotation.md` | 点 Demo 元素写说明、回读标注 |

只做其中一项时，直接读那一份说明，不必跑完整条链路。

## 二、开始前只确认三件事

1. **功能名**：一句话能说清，例如「活动列表批量导出」。
2. **需求描述**：改什么、给谁用、解决什么问题。
3. **文档根目录**：默认当前项目根下的 `.pm/`。

缺哪一项，只问最关键的一个问题，其余按合理假设继续，并在产出里标「待确认」。

不要强制头脑风暴，不要先给一长串问题清单。用户已经说清楚就直接开工。

## 三、固定步骤

### Step 0 · 建或找功能文件夹

- 功能 ID 格式：`F-YYYY-MMDD-<短名>`，短名不超过 12 个字。
- 目录：`<文档根>/.pm/features/<功能id>/`。
- 已存在就读取，不覆盖；不存在就新建并写 `feature.json`：

```json
{
  "id": "F-2026-1205-批量导出",
  "name": "活动列表批量导出",
  "description": "给活动列表加批量导出。"
}
```

### Step 1 · 读现状（改已有功能必做）

依次读取：`feature.json`、`prd.md`、`flow.json`、`fields.json`、`changes.md`、
`annotations.json`。

先用四句话说明：现有行为 / 本次变更 / 不变的行为 / 可能受影响的回归范围。
新功能跳过本步。

### Step 2 · PRD

读 `references/prd.md`，输出 `prd.md`。

- 严格用固定七章骨架，不增删章节、不跳号。
- 一份 PRD 只有一条主流程，写在 2.3，对应 `flow.json` 全量节点。
- 每个 4.x 需求单元就是一个功能点，4.x.6 只写主流程上的一段连续节点，开头标
  「对应主流程：起始节点 → 结束节点」。
- 4.x.7.3「输入和输出」必须与后面的 `fields.json` 对齐。
- 页面与交互只写行为和规则，不写像素、颜色、组件实现。
- 不确定的内容标「待确认」，不编造。

需求分析、编写细则、审查清单、Word 导出分别在
`references/prd/01-analysis.md` 到 `04-output.md`。

### Step 3 · 流程

读 `references/flow.md`，输出 `flow.json`。

- 只含 `nodes` 和 `edges`。
- 一份 PRD 只有一条主流程，`nodes/edges` 就是全量，不再按功能点拆多份。
- 每个节点能在 PRD 的 2.3 和 4.x.6 里找到对应步骤。
- 功能点只能引用主流程上连续的一段节点，允许与相邻段共享首尾节点。
- 节点标注本次是「新增 / 改造 / 复用」。
- 流程里出现的状态，必须落到 `fields.json` 的枚举或 PRD 的状态表里。

### Step 4 · 字段

读 `references/fields.md`，输出 `fields.json`。

- 覆盖三类：页面字段、状态枚举、接口入参出参。
- 枚举必须写全，不允许写「等」「其他」这种含糊值。
- 没有的键留空字符串，不要省略键。

### Step 5 · 变更清单

读 `references/changes.md`，输出或更新 `changes.md`。

- 第一次建功能也要写，标为「首版」。
- 只写行为变化，不写代码 diff。
- 用户已有的标注若还没挂到流程步骤，放进「未归类标注」，不许丢。

### Step 6 · 自检并交付

逐项检查：

- 五个文件都在同一个功能文件夹里；
- 功能 ID 在 `feature.json`、PRD 文档信息、`changes.md` 里一致；
- 流程节点与 PRD 的流程步骤对得上；
- `fields.json` 的枚举没有「等」；
- PRD 里没有把假设写成事实，未确认项都标了「待确认」。

最后只回三句话：

1. 功能文件夹在哪；
2. 这次产出了哪几个文件，用户打开哪个能看到；
3. 哪些是待确认。

定稿时各存一份快照，只增不改：

```text
<功能文件夹>/history/prd/<YYYY-MM-DD-HHmm>.md
<功能文件夹>/history/changes/<YYYY-MM-DD-HHmm>.md
```

## 四、固定目录

```text
.pm/catalog.json
.pm/features/<功能id>/
  feature.json
  prd.md
  flow.json
  fields.json
  changes.md
  annotations.json
  history/
    prd/
    changes/
```

一个功能一个文件夹，不是一次会话、也不是一个任务。跨会话、跨任务、跨人都认这个
文件夹。

`catalog.json` 是 PRD 库的目录：分类 → 多份 PRD。**一份 PRD 就是一个功能文件夹**，
不是一份大 PRD 里的章节。

```text
分类：工单服务
  PRD：简易工单（总览）  → .pm/features/F-2026-1205-ticket/
  PRD：新建工单          → .pm/features/F-2026-1205-ticket-create/
  PRD：工单状态流转      → .pm/features/F-2026-1205-ticket-status/
分类：活动运营
  PRD：活动列表          → .pm/features/F-2026-1205-activity/
```

`catalog.json` 的最小结构：

```json
{
  "categories": [
    {
      "id": "ticket",
      "title": "工单服务",
      "prds": [
        {
          "id": "ticket-create",
          "title": "新建工单",
          "feature": "F-2026-1205-ticket-create",
          "demo": { "route": "/tickets", "state": "new" },
          "flow": ["c1", "c2", "c3", "c4", "c5"],
          "anchors": ["btn-new-ticket", "modal-new-ticket"],
          "functions": [
            {
              "id": "open",
              "title": "打开弹窗",
              "section": "6. 页面与交互",
              "flow": ["c1"],
              "anchors": ["btn-new-ticket", "modal-new-ticket"]
            }
          ]
        }
      ]
    }
  ]
}
```

`demo` 写 Demo 的页面和 `?s=` 状态；`flow` 写这份 PRD 经过的流程节点；`anchors`
写 `data-pm-id`。`functions` 是这份 PRD 下的功能点：`section` 写这个功能点对应的
4.x 需求单元标题（能唯一匹配到标题即可），`flow` 和 `anchors` 写这个功能点用到的
步骤和元素。
`functions[].flow` 必须是主流程上连续的一段，不能跳节点，也不能为空；允许与相邻
功能段共享首尾节点。
点功能点后，右栏只显示该章节、流程高亮该功能的步骤、Demo 高亮对应元素。
`demo` 为 `null` 时，左栏显示空心圆和「未关联原型」。

## 五、增量修改规则

- 改一处只动相关段落，不整篇重写。
- 每次改动都往 `changes.md` 追加，不覆盖上一版。
- 删掉的内容写进「删除」并说明原因。
- 未定稿不生成历史快照，避免一堆半成品。
- 同一个功能跨多个会话、多个任务，只要落到同一个文件夹，就继续改这一份。

## 六、Demo 标注（可选）

标注只解决一件事：这句话说不清，直接指到屏幕上的那个元素。

需要时读 `references/annotation.md`，把说明写进 `annotations.json`。

如果项目里有工作台（见仓库 `workbench/`）：

- 工作台用 iframe 加载 Demo，点元素弹气泡，旁边直接写；
- 顶栏「编辑」可改文档、写备注；「评审」只读，Demo 可正常点击；
- 标注按 `data-pm-id` → `id` → DOM 路径定位，不用像素坐标。
- 左栏是 PRD 库：分类 → 一份份 PRD，不是某份 PRD 的章节。
- 点一份 PRD，右侧显示整份 `prd.md`，中间切到它的 `demo`，流程/字段/变更也换成它的功能文件夹。
- 点 Demo 元素或流程节点会反向选中对应 PRD。
- 地址栏带 `#<分类id>/<PRD id>`，刷新和分享都能回到同一份 PRD。

没有工作台也能用：直接维护 `annotations.json`，或跳过标注。标注不是必填项。

## 七、硬约束

- 一个功能一个文件夹，不同功能不合并。
- 章节骨架不许自由增删。
- 一份 PRD 只有一条主流程；功能点只能是它上面的连续段。
- 不做全量 PRD，只写本次功能涉及的范围。
- 不生成业务代码，除非用户明确要求；本 skill 只写文档和 JSON。
- 不虚构接口、数据、指标、权限规则。
- 不把假设写成事实；没有依据的内容标「待确认」。

## 八、常见说法对应动作

| 用户说 | 执行 |
| --- | --- |
| 「给 XX 做需求：……」 | Step 0 → 6 全跑 |
| 「只要 PRD」 | Step 0 → 2 |
| 「补一下流程」 | Step 1 → 3 |
| 「整理字段」 | Step 1 → 4 |
| 「这次改了什么，交付给研发」 | Step 1 → 5 → 6 |
| 「继续上次那个功能」 | 先定位已有文件夹，再走 Step 1 和相关步骤 |
| 「这个地方加个说明」 | 读 `references/annotation.md`，写 `annotations.json` |
