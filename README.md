<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="PM Studio：把 PRD 库、流程图、字段和变更接到你的项目里">
</p>

<p align="center">
  <strong>把 PRD 库、流程图、字段和变更，直接接到你正在做的项目里。</strong><br>
  页面右下角一个「评」按钮，打开就是评审界面；交付包不包含任何假 Demo。
</p>

<p align="center">
  <a href="#三步接入">三步接入</a> ·
  <a href="#下载">下载</a> ·
  <a href="#skill-怎么装">Skill</a> ·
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

## 看一眼

![评审界面：左侧 PRD 库，右侧流程画布](./pm-studio-kit/screenshots/02-review-open-prd.png)

![点页面元素上的 P，右侧定位到对应 PRD 和流程步骤](./pm-studio-kit/screenshots/04-p-locate.png)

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

然后双击项目根目录的 `启动评审.command`，浏览器打开：

```text
http://127.0.0.1:5174/
```

**打开这个地址，不是你项目自己的地址。** 评审壳会代理你的项目页面，并自动注入「评」按钮和元素定位脚本，项目不用改入口 HTML。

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
- 评审入口端口冲突：改 `"port"`。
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

## 仓库结构

```text
pm-studio/
├ pm-studio-kit/              ← 给别人用的完整套件（不含 Demo）
│ ├ app/                      评审壳
│ ├ skill/pm-studio/          可直接导入的 Skill
│ ├ seed/.pm/                 空项目种子
│ ├ install.sh
│ ├ install.command
│ └ 启动评审.command
├ skills/pm-studio/           Skill 源文件
├ workbench/                  开发用实验台，含假 Demo，不随套件发布
├ assets/readme/              README 视觉资产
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

GitHub 是唯一真源，Multica 里的是副本。

```bash
multica skill list --output json          # 找到 pm-studio 的 id
multica skill refresh <skill-id>          # 从 GitHub 重新拉取
```

更新会保留 skill ID 和已绑定的 Agent，只替换内容。每次改动都写进 [`CHANGELOG.md`](CHANGELOG.md)。

## License

[MIT](LICENSE) © 2026 xuhao199747-code
