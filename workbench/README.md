# PM 工作台实验台

一个独立的小应用，用来验证「点元素 → 写说明 → 落文件 → 刷新还在」这条链路。它不依赖任何真实项目。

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
  顶栏「编辑」表示 MD 可改、点元素可写备注；切成「评审」后内容只读、Demo 可正常操作。
- `5174`：评审壳。`/__pm/` 是工作台自己，`/__pm/pm-launcher.js` 是悬浮球脚本；
  根路径会把请求转发到目标项目，供本地调试使用。

旧的静态页在 `fixtures/demo/`，只作备份，`npm run dev` 不再启动它。

## 接真实项目

在真实项目的入口 HTML 里加一个脚本标签，不用改 React 代码：

```html
<script
  src="http://127.0.0.1:5174/__pm/pm-launcher.js"
  data-feature="F-2026-1205-ticket"
  data-workbench="http://127.0.0.1:5174"
></script>
```

刷新页面后右下角出现「评」。点开时，悬浮球会把当前页面地址作为 `target` 传给评审壳，
所以不需要再手填地址，也没有「切换」按钮。

本地调试时，评审壳会通过代理把 `pm-boot.js` 注入目标页面。
真实部署时，评审壳要和 Demo **同域**（例如把 `dist/` 放到站点的 `/__pm/`），
否则 iframe 跨域，父页面拿不到元素位置；跨域定位方案还没做。

## 文件在哪

```text
.pm/features/<功能id>/
  feature.json
  prd.md
  flow.json
  fields.json
  changes.md
  annotations.json
```

读写走 `/__pm/file` 和 `/__pm/save`，路径限制在 `.pm/` 内。

## 已知边界

- 只转发 HTTP，目标项目的 HMR / WebSocket 没接。
- 目标 HTML 若被 gzip 压缩，不注入脚本。
- 打开评审模式会重新加载一次 Demo，未提交的表单内容会丢。
