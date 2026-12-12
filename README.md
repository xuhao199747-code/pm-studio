<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="PM Studio：把 PRD 库、流程图、字段和变更接到你的项目里">
</p>

<p align="center">
  <strong>把 PRD 库、流程图、字段和变更，直接接到你正在做的项目里。</strong><br>
  页面右下角一个「评」按钮，打开就是评审界面；交付包不包含任何假 Demo。
</p>

<p align="center">
  <a href="https://github.com/xuhao199747-code/pm-studio/releases/latest">
    <img src="https://img.shields.io/badge/下载-安装包-2f6df6?style=for-the-badge" alt="下载安装包">
  </a>
  <a href="#三步接入">
    <img src="https://img.shields.io/badge/查看-接入文档-111827?style=for-the-badge" alt="查看接入文档">
  </a>
  <a href="#skill-怎么装">
    <img src="https://img.shields.io/badge/导入-Skill-34D399?style=for-the-badge" alt="导入 Skill">
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/github/v/release/xuhao199747-code/pm-studio?style=flat-square&label=release" alt="release">
  <img src="https://img.shields.io/github/license/xuhao199747-code/pm-studio?style=flat-square" alt="license">
  <img src="https://img.shields.io/badge/node-%3E%3D18-339933?style=flat-square&logo=node.js&logoColor=white" alt="node">
  <img src="https://img.shields.io/badge/demo-不含-ff6b6b?style=flat-square" alt="no demo">
</p>

<p align="center">
  <a href="#这是什么">这是什么</a> ·
  <a href="#三步接入">三步接入</a> ·
  <a href="#skill-怎么装">Skill</a> ·
  <a href="#常见问题">常见问题</a> ·
  <a href="CHANGELOG.md">更新日志</a> ·
  <a href="LICENSE">License</a>
</p>

## 这是什么

PM Studio 是一套本地评审套件，由两部分组成：

| 部分 | 作用 | 没有它会怎样 |
| --- | --- | --- |
| `pm-studio-kit/` | 评审界面：左侧 PRD 库、右侧 PRD / 流程 / 字段 / 变更、右下角「评」、元素 P 标注 | 只有文档，没有界面 |
| `skills/pm-studio/` | 给 AI 的写作规范：把需求写成 `.pm/` 里的 `prd.md`、`flows.json`、`fields.json`、`changes.md` | 有界面，但没有内容 |

两个都装，才是完整的一套。**只装 Skill 不会自动出现界面。**

## 适合谁

- 产品经理：想把 PRD、流程、字段、变更放在一个地方评审，不想再拼在线文档。
- 独立开发者 / 小团队：项目还在本地开发，但希望需求文档和页面能对得上。
- 用 Codex / Claude Code / Multica 的人：已经让 AI 写文档，只差一个能点开的界面。

**不适合**：想直接部署到线上给外部客户看；项目没有本地 dev server；只想让 AI 输出一份 Word / Markdown。最后一种只装 Skill 就够了。

## 看一眼

<p align="center">
  <img src="./assets/readme/review.gif" width="100%" alt="PM Studio 评审界面演示：PRD 库、流程画布、P 定位、字段和变更">
</p>

> 截图里的中间页面是测试用假项目，只用来说明界面；交付包不包含它。

| 左边：PRD 库 | 右边：流程画布 | 页面：P 定位 |
| --- | --- | --- |
| 分类 → PRD → 功能点，点一下整份文档和流程一起切换。 | 节点可拖动、连线、改名，改动自动写回 `flows.json`。 | 点页面元素上的 P，右侧跳到对应 PRD 和流程步骤。 |

## 三步接入

### 方式 A：下载 Release（推荐）

1. 打开 [Releases](https://github.com/xuhao199747-code/pm-studio/releases/latest)，下载 `pm-studio-kit-v*.zip`。
2. 解压，进入 `pm-studio-kit/`。
3. 把套件装进你的项目：

```bash
./install.sh /path/to/your-app http://127.0.0.1:5173
```

### 方式 B：从 GitHub 克隆

```bash
git clone https://github.com/xuhao199747-code/pm-studio.git
cd pm-studio
./pm-studio-kit/install.sh /path/to/your-app http://127.0.0.1:5173
```

### 安装后启动

```bash
cd /path/to/your-app
npm run dev
```

再双击项目根目录的 `启动评审.command`，它会启动后台评审服务（默认端口 `5174`，被占用会自动顺延）。这个端口只是后台依赖，不要给用户。

最后一步是把「评」接进项目自己的页面：按 `skills/pm-studio/references/embed.md` 注入 `pm-launcher.js`（仅开发环境），项目不用改业务代码。

**只记这一个地址：项目自己的 dev 地址**，例如 `http://127.0.0.1:5173/`。右下角出现且只有一个「评」，点开 URL 不变、全屏评审、能关回页面，才算接好。

评审服务端口（默认 `5174`）、`评审端口/__pm/` 都只是后台，不要写进交付说明。

## 下载

- 最新 Release：<https://github.com/xuhao199747-code/pm-studio/releases/latest>
- 发布包内容：评审壳、Skill、安装脚本、启动脚本、空项目种子、说明文档。
- 发布包**不包含** `workbench/fixtures/` 里的假 Demo。

## 安装脚本做了什么

- 复制评审壳到 `<项目>/.pm-studio/app/`
- 写配置到 `<项目>/.pm-studio/config.json`
- 创建 `<项目>/.pm/features/`
- 只在 `.pm` 不存在时放示例数据，**不覆盖已有 `.pm`**
- 把 `启动评审.command` 放到项目根目录
- 首次安装时在 `.pm-studio/app` 里执行 `npm install`

要求：Node.js 18 或更高版本。

## 端口不同改哪一行

打开 `<项目>/.pm-studio/config.json`：

```json
{
  "projectRoot": "..",
  "target": "http://127.0.0.1:5173",
  "port": 5174,
  "feature": "F-initial"
}
```

- 你的项目 dev server 端口不同：改 `"target"`。
- 后台评审服务端口冲突：改 `"port"`（只影响后台，不影响交付地址）。
- 想默认打开某份 PRD：改 `"feature"`，填 `.pm/features/` 下的目录名。

## Skill 怎么装

### Multica

```bash
multica skill import \
  --url https://github.com/xuhao199747-code/pm-studio/tree/main/skills/pm-studio
```

也可以在 Multica 的 Skill 页面选择「从 GitHub 导入」，填同一个地址，再把 `pm-studio` 绑定给需要用的 Agent。

### Codex

```bash
mkdir -p ~/.codex/skills
cp -R pm-studio-kit/skill/pm-studio ~/.codex/skills/
```

如果你只 clone 了仓库、没有用套件，也可以：

```bash
cp -R skills/pm-studio ~/.codex/skills/
```

### 开始用

```text
用 pm-studio 给「示例功能」做一份 PRD，
流程写进 flows.json，字段整理到 fields.json。
```

一次迭代一个 `.pm/features/<PRD-id>/` 文件夹，不是一次会话一个文件夹。

## 数据在哪

评审界面只读项目根目录的 `.pm/`：

| 界面位置 | 读的文件 |
| --- | --- |
| 左侧 PRD 库 | `.pm/catalog.json` |
| 右侧「PRD」 | `.pm/features/<feature>/prd.md` |
| 右侧「流程」 | `.pm/features/<feature>/flows.json`（兼容旧 `flow.json`） |
| 右侧「字段」 | `.pm/features/<feature>/fields.json` |
| 右侧「变更」 | `.pm/features/<feature>/changes.md` |

## P 按钮怎么出现

给项目页面里的元素加 `data-pm-id`，并在 `.pm/catalog.json` 的 `anchors` 里写同一个值：

```html
<button data-pm-id="btn-submit">提交</button>
```

评审壳只给有映射的元素显示 P；没有映射的元素不受影响。这只是元素标注，不需要改构建配置、入口文件或路由。

## 边界

- 只支持本地开发：项目 dev server 和评审壳都跑在本机。
- 不做跨域 iframe：项目页面必须通过评审壳代理访问。
- 不做静态部署：`vite build` 产物不带 `.pm` 数据，也不代理目标项目。
- 不生成项目的业务页面。

## 常见问题

<details>
<summary>只装 Skill，为什么没有界面？</summary>

Skill 是给 AI 看的写作规范，只负责产出 `.pm/` 里的文档和 JSON。左侧 PRD 库、右侧流程画布和「评」按钮在 `pm-studio-kit/app/` 里，需要单独安装。
</details>

<details>
<summary>打开项目自己的地址，为什么没有「评」？</summary>

说明「评」还没接进项目页面。先确认 `启动评审.command` 已在跑（后台评审服务），再按 `skills/pm-studio/references/embed.md` 在项目里注入 `pm-launcher.js`（仅开发环境）。刷新项目地址后右下角才会出现「评」。
</details>

<details>
<summary>我的项目不是 5173 端口怎么办？</summary>

打开 `<项目>/.pm-studio/config.json`，把 `"target"` 改成你的 dev server 地址；后台评审服务端口冲突就改 `"port"`。
</details>

<details>
<summary>为什么会出现三个地址？</summary>

只有一个地址是交付地址：项目自己的 dev server（常见 `5173`，右下角带「评」）。

- 项目 dev 地址：**唯一入口**，也是唯一要交给用户的地址。
- 评审服务端口（默认 `5174`）：后台依赖，代理项目页、提供评审工作台，不交付。
- `评审端口/__pm/`：评审壳内部页面，只给「评」弹出的 iframe 用，不交付。

如果看到两个带「评」的页面，说明项目页和评审服务的自检页都在，交给用户时只给项目 dev 地址。
</details>

<details>
<summary>我的项目自己就占了 5174 怎么办？</summary>

首次安装时会自动往后找空闲端口（5175、5176…）。它只影响后台评审服务，不影响你交付的项目地址；也可以在 `<项目>/.pm-studio/config.json` 里改 `"port"`。
</details>

<details>
<summary>页面元素上没有 P？</summary>

P 需要两个条件：元素上有 `data-pm-id="..."`，并且 `.pm/catalog.json` 的 `anchors` 里写了同一个值。没有映射的元素不会显示 P。
</details>

<details>
<summary>能不能部署到线上？</summary>

当前版本是本地评审工具，不支持静态部署和跨域 iframe。`vite build` 产物不带 `.pm` 数据，也不代理目标项目。
</details>

<details>
<summary>重新安装会不会覆盖我的 PRD？</summary>

不会。安装脚本只在 `.pm` 不存在时放示例数据，不覆盖已有 `.pm`；已有 `.pm-studio/config.json` 也会保留。
</details>

## 仓库结构

```text
pm-studio/
├ 📦 pm-studio-kit/           ← 给别人用的完整套件（不含 Demo）
│ ├ 🖥️ app/                   评审壳
│ ├ 🧠 skill/pm-studio/       可直接导入的 Skill
│ ├ 🌱 seed/.pm/              空项目种子
│ ├ 🖼️ screenshots/           界面截图
│ ├ install.sh
│ ├ install.command
│ └ 启动评审.command
├ 🧠 skills/pm-studio/        Skill 源文件
├ 🧪 workbench/               开发用实验台，含假 Demo，不随套件发布
├ 🎨 assets/readme/           README 视觉资产
├ CHANGELOG.md
└ LICENSE
```

## 开发

`workbench/` 是开发用实验台，带一个假项目和假数据，只用来改评审壳，不放进交付包。

```bash
cd workbench
npm install
npm run dev
```

打开 `http://127.0.0.1:5179/tickets`，点右下角「评」。

## 更新

GitHub 是唯一真源，Multica 里的是副本。更新分三件事：Skill、项目里的评审界面、重启并核对版本。
只刷新 Skill 会出现「文档是新版、界面是旧版」，所以最后一定要对版本。

### 1. 更新 Skill

```bash
multica skill list --output json          # 找到 pm-studio 的 id
multica skill refresh <skill-id>          # 从 GitHub 重新拉取
```

更新会保留 skill ID 和已绑定的 Agent，只替换内容。

不在 Multica 的环境（Codex 本地目录、clone 的仓库、旧 zip）不会自动同步：

```bash
git -C /path/to/pm-studio pull
```

然后重新复制 `skills/pm-studio`，或直接用最新套件里的 `pm-studio-kit/skill/pm-studio`。

### 2. 更新评审界面

项目里装过套件的，用最新套件重新跑一次安装脚本：

```bash
/path/to/pm-studio-kit/install.sh /path/to/your-app http://127.0.0.1:5173
```

它只覆盖 `<项目>/.pm-studio/app/`，保留 `.pm/` 和 `.pm-studio/config.json`，不会删已生成的 PRD。

安装脚本会把套件版本写进 `<项目>/.pm-studio/VERSION`。

### 3. 重启评审服务

评审服务启动时加载配置，只换文件不重启，页面跑的还是旧代码。关掉评审窗口，
再双击项目根目录的 `启动评审.command`。安装脚本发现端口被占用时会提示这一步。

### 4. 核对版本

三处必须一致，且都等于仓库最新 `CHANGELOG.md` 的版本：

```bash
grep -m1 '当前版本' skills/pm-studio/SKILL.md        # Skill 说明书
cat /path/to/your-app/.pm-studio/VERSION             # 项目里装的评审界面
curl -s http://127.0.0.1:5174/__pm/capabilities      # 正在跑的评审服务
```

任何一处对不上（包括 `version: "unknown"`）都说明还有东西是旧的。旧版本没有 `VERSION`
文件、`capabilities` 也没有 `version` 字段，用这一点判断该重装。

### 页面检查

- 项目 dev 地址右下角只有一个「评」，点击后 URL 不变地打开评审；
- 把 `pm-studio` skill 的「前置 · 接入」第 2 步重做一遍，确认注入参数没变。

也可以直接对 Agent 说：

```text
更新 pm-studio
```

Agent 会自己读最新版本、刷 Skill、重装界面、核对这三处，不用报版本号。

每次改动都写进 [`CHANGELOG.md`](CHANGELOG.md)。

另外，项目里装过评审界面时，Skill 每次被使用都会先比对自身版本和 `<项目>/.pm-studio/VERSION`；
不一致就自动重装，不需要用户额外说「更新」。

## License

[MIT](LICENSE) © 2026 xuhao199747-code
