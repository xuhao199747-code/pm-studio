# PM 工作台实验台

一个独立的小应用，用来验证「PRD、流程、字段、变更和 Demo 联动」这条链路。它不依赖任何真实项目。

## 启动

双击 `启动工作台.command`。第一次会装依赖，之后每次双击直接打开浏览器。

或者在终端里：

```bash
npm install
npm run dev
```

打开 `http://127.0.0.1:5179/tickets`，点页面右下角的「评」。

启动时会同时起两个进程：

- `5179`：React 假项目（Vite + React 18），`/` 是活动列表，`/tickets` 是工单中心。
  页面右下角有可拖动的「评」悬浮球，点开进入 PRD 工作台，点「关闭」或按 Esc 切回去。
  顶栏「编辑」表示 MD 可改；切成「评审」后内容只读。两种模式 Demo 都能正常操作。
- `5174`：评审壳。`/__pm/` 是工作台自己，`/__pm/pm-launcher.js` 是悬浮球脚本；
  根路径会把请求转发到目标项目，供本地调试使用。

旧的静态页在 `fixtures/demo/`，只作备份，`npm run dev` 不再启动它。

## 接真实项目

把两个静态脚本放进项目的 `public/__pm/`，构建时会原样带到 `dist/__pm/`：

```text
public/__pm/pm-boot.js
public/__pm/pm-launcher.js
```

再在入口 HTML 的 `</body>` 前加两个同源脚本标签，不用改 React 代码：

```html
<script src="/__pm/pm-boot.js"></script>
<script
  src="/__pm/pm-launcher.js"
  data-feature="F-2026-1205-ticket"
></script>
```

这样构建产物本身就带「评」按钮，不再依赖评审壳往 HTML 里注入。
两个脚本走同源路径，评审服务没启动时按钮仍在，点开只提示连接失败，不影响 Demo。

本地开发由 Vite 把 `/__pm/` 代理到 `127.0.0.1:5174`。生产环境用 Nginx 做同源反代：

```nginx
location = /__pm/pm-launcher.js { try_files /__pm/pm-launcher.js =404; }
location = /__pm/pm-boot.js     { try_files /__pm/pm-boot.js =404; }
location /__pm/ {
  proxy_pass http://127.0.0.1:5174;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
}
```

评审服务要和 Demo **同域**，否则 iframe 跨域，父页面拿不到元素位置。
公网访问时给 `/__pm/` 加 IP 白名单或 basic auth；只读场景可设 `PM_READONLY=1`。

## 文件在哪

```text
.pm/features/<PRD-id>/
  feature.json
  prd.md
  flows.json
  fields.json
  changes.md
```

读写走 `/__pm/file` 和 `/__pm/save`，路径限制在 `.pm/` 内。
删除文件夹或 PRD 时走 `/__pm/trash`，文件会移到 `.pm/.trash/`，不会直接物理删除。

## 流程编辑与导出

右栏「流程」默认显示当前功能所属的那条完整流程，功能段高亮；有多条流程时可切到
「全部」，把整份 PRD 的流程串起来看。编辑模式下可拖动节点、双击改名、从节点圆点拖到
空白处直接生成并连上下一节点、Delete 删除、全屏查看，改动自动写回 `flows.json`。
点任意节点会高亮它连着的整串节点，点 Demo 元素右上角 P 会切到对应流程并高亮那一段。

- 「下载流程 .md」：当前流程（或全部流程）的 Mermaid 图、步骤表和连线表。
- 顶栏「下载 Markdown」：整份 PRD 合并版，包含全部流程。
- 顶栏「下载交付包」：压缩包，包含合并 Markdown、每条流程文件和结构化 JSON。

## 已知边界

- 只转发 HTTP，目标项目的 HMR / WebSocket 没接。
- 目标 HTML 若被 gzip 压缩，不注入脚本。
- 打开评审模式会重新加载一次 Demo，未提交的表单内容会丢。
