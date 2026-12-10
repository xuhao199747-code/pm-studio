# PM Studio 套件

把 PM Studio 的评审界面接到任意前端项目里：左侧 PRD 库，右侧 PRD / 流程 / 字段 / 变更，页面右下角一个「评」按钮。交付包不含任何假 Demo 页面。

## 从 GitHub 安装

### 方式 A：下载 Release

打开 <https://github.com/xuhao199747-code/pm-studio/releases/latest>，下载 `pm-studio-kit-v*.zip`，解压后进入 `pm-studio-kit/`，继续看下面的「三步接入」。

### 方式 B：克隆仓库

```bash
git clone https://github.com/xuhao199747-code/pm-studio.git
cd pm-studio
./pm-studio-kit/install.sh /path/to/your-app http://127.0.0.1:5173
```

## 它和 Skill 的关系

- 这个目录（`pm-studio-kit/`）= 界面 + 安装脚本 + Skill，装上才有「评」和左侧 PRD 库。
- 只导入 Skill = AI 会写 PRD、流程、字段、变更，但不会出现界面。
- 两个都装，才是完整的一套。

## 包里有什么

```text
pm-studio-kit/
├ app/                评审壳（Vite + React）
├ skill/pm-studio/    PRD / 流程 / 字段 / 变更的写作 skill
├ seed/.pm/           空项目的初始目录和示例 PRD
├ install.sh          命令行安装
├ install.command     双击安装
├ 启动评审.command     双击启动
└ LICENSE             MIT
```

## 看一眼

![评审界面：左侧 PRD 库，右侧流程画布](./screenshots/02-review-open-prd.png)

![点页面元素上的 P，右侧定位到对应 PRD 和流程步骤](./screenshots/04-p-locate.png)

## 三步接入

### 1. 安装到目标项目

命令行：

```bash
cd pm-studio-kit
./install.sh /path/to/your-app http://127.0.0.1:5173
```

或者双击 `install.command`，按提示输入目标项目根目录和目标 dev server 地址。

安装脚本会：

- 复制评审壳到 `<项目>/.pm-studio/app/`
- 写配置到 `<项目>/.pm-studio/config.json`
- 创建 `<项目>/.pm/features/`
- 只在 `.pm` 不存在时放一份示例 catalog 和示例 PRD，**不会覆盖已有 `.pm`**
- 把 `启动评审.command` 放到项目根目录
- 首次运行时在 `.pm-studio/app` 里执行 `npm install`

### 2. 先启动目标项目的 dev server

```bash
cd /path/to/your-app
npm run dev
```

后台评审服务会代理这个 dev server。它没启动时，「评」点开会显示「目标项目没有响应」。

### 3. 双击启动评审

双击项目根目录的 `启动评审.command`，它会启动后台评审服务（默认端口 `5174`；被目标项目占用时会自动顺延）：

```text
http://127.0.0.1:5174/
```

这个地址只是后台依赖，不是交付入口。

### 4. 把「评」接进目标项目页面

在目标项目里注入一个仅开发环境的 script（`pm-launcher.js`），参数和写法见
`skill/pm-studio/references/embed.md`。注入后打开目标项目自己的 dev 地址，
右下角出现「评」才算接好。

**唯一交付地址是目标项目自己的 dev 地址**，例如 `http://127.0.0.1:5173/`。
评审服务端口和 `评审端口/__pm/` 都只是后台，不要给用户。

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

- 目标项目 dev server 端口不同：改 `"target"` 这一行。
- 后台评审服务端口冲突：改 `"port"` 这一行（只影响后台，不影响交付地址）。
- 想默认打开某份 PRD：改 `"feature"` 这一行（填 `.pm/features/` 下的目录名）。
- 项目根目录一般保持 `".."`，它相对 `.pm-studio/` 指向项目根。

也可以用环境变量临时覆盖：`PM_PROJECT_ROOT`、`PM_TARGET`、`PM_PORT`、`PM_FEATURE`。

## 数据放在哪

评审界面只读目标项目根目录的 `.pm/`：

| 界面位置 | 读的文件 |
| --- | --- |
| 左侧 PRD 库 | `.pm/catalog.json` |
| 右侧「PRD」 | `.pm/features/<feature>/prd.md` |
| 右侧「流程」 | `.pm/features/<feature>/flows.json`（兼容旧 `flow.json`） |
| 右侧「字段」 | `.pm/features/<feature>/fields.json` |
| 右侧「变更」 | `.pm/features/<feature>/changes.md` |

`catalog.json` 里每个 PRD 的 `feature` 字段指向 `features/` 下的文件夹名。

## P 按钮怎么出现

目标页面里给元素加 `data-pm-id="..."`，并在 `catalog.json` 的 PRD / 功能点 `anchors` 里写同一个值。评审壳会把有映射的元素标上 P；没有映射的元素不会出现 P。

```html
<button data-pm-id="btn-submit">提交</button>
```

这只是元素标注，不需要改构建配置、入口文件或路由。

## 边界

- 只支持本地开发：目标 dev server 和评审服务都跑在本机或同一内网。
- 允许项目页跨域嵌入评审服务：两边必须同协议，评审服务不能设置 `X-Frame-Options` 或 `frame-ancestors` 限制。
- 评审服务必须能访问目标 dev server，否则「评」打开后预览区没有内容。
- 不做静态部署：`vite build` 产物不带 `.pm` 数据，也不代理目标项目。
- 不生成目标项目的业务页面。
- 目标项目首次接入要加一段 dev-only 的 launcher 注入；业务 HTML 和组件不用改。

## 常见问题

**右下角没有「评」**

说明还没把「评」接进项目页面。按 `skill/pm-studio/references/embed.md` 注入 `pm-launcher.js`（仅开发环境），再确认后台评审服务已启动，然后刷新项目地址。

**页面显示「目标项目没有响应」**

目标 dev server 没启动，或 `config.json` 的 `target` 写错。先启动目标项目，再刷新。

**端口被占用**

首次安装会自动往后找空闲端口；装好以后要改，就改 `.pm-studio/config.json` 的 `port`，再重新双击 `启动评审.command`。

**想更新评审壳**

重新运行 `install.sh` 会覆盖 `.pm-studio/app/`，但保留 `.pm-studio/config.json` 和 `.pm/`。

## Skill

`skill/pm-studio/` 是原来的写作 skill，内容未改。

### Multica

```bash
multica skill import \
  --url https://github.com/xuhao199747-code/pm-studio/tree/main/skills/pm-studio
```

### Codex

```bash
mkdir -p ~/.codex/skills
cp -R skill/pm-studio ~/.codex/skills/
```

导入后，让 Agent 把 PRD、`flows.json`、`fields.json`、`changes.md` 写进目标项目的 `.pm/features/<feature>/`，评审界面就能直接看到：

```text
用 pm-studio 给「示例功能」做一份 PRD，
流程写进 flows.json，字段整理到 fields.json。
```

## License

[MIT](./LICENSE)
