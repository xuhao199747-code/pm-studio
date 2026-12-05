# M1 实验台测试报告

- 执行时间：2026-12-05（本地）
- 环境：macOS，Node v24.22.3，npm 11.19.1
- 浏览器工具：`ego-browser`（按 workspace 规则，未使用 Chrome / Playwright / 内置浏览器）
- 服务地址：http://127.0.0.1:5174

## 一、启动

```bash
cd lab
npm install        # added 69 packages，成功
npm run dev        # VITE v5.4.21 ready in 230 ms，端口 5174
```

结果：启动成功，`http://127.0.0.1:5174/` 返回 200。`npx tsc --noEmit` 退出码 0。

## 二、接口自检

```text
GET  /__pm/features                         -> ["F-2026-1205-demo"]
GET  /__pm/file?path=.pm/.../prd.md         -> 200，返回 PRD 文本
GET  /__pm/file?path=package.json           -> 400（路径穿越被拦截）
GET  /demo/index.html                       -> 200
GET  /pm-boot.js                            -> 200
POST /__pm/save  {path: ".pm/.../x.txt"}    -> {"ok":true}
```

## 三、逐项验证

| # | 步骤 | 预期 | 实际 | 截图 |
| --- | --- | --- | --- | --- |
| 1 | 打开首页 | 顶栏 / 左栏 / 画布 iframe / 右栏 / 底栏齐全 | 五区齐全；左栏「前台→活动列表、活动详情 / 后台→活动配置」；画布加载 `/demo/index.html`；右栏四个 Tab；底栏提示点击元素 | `artifacts/01-home.png` |
| 2 | 点 Demo 里的「+ 新建活动」 | 底栏出现五列可编辑 | 底栏出现「触发 / 前置条件 / 反馈 / 跳转 / 异常」五列，目标显示 `data-pm-id: btn-create` | `artifacts/02-select.png` |
| 3 | 填写五列并保存 | 写回 `annotations.json` | 页面提示「交互说明已保存」，文件新增 `btn-create` 条目，标注数 1→2 | `artifacts/03-save.png` |
| 4 | 刷新页面 | pin 仍在原按钮上 | 两个 pin（导出、新建活动）重新出现，坐标分别为 `458.3px`、`485.5px`，贴在按钮右侧 | `artifacts/04-reload-pins.png` |
| 5 | 右栏 PRD 改一行 → 等 500ms → 刷新 | 内容不丢 | 追加「【验证标记】PRD 编辑已写入文件。」，`prd.md` 第 21 行出现该标记；刷新后 textarea 仍包含 | `artifacts/05-prd-edit.png` |
| 6 | 点左栏「活动配置」 | 右栏内容切到该章节 | 右栏标题变为「后台 / 活动配置」，正文切换为导出上限规则 | `artifacts/06-chapter-switch.png` |
| 7 | 切到「流程 / 字段 / 变更」 | 各自渲染 | 流程渲染 6 步表格 + 6 条连线 + Mermaid 源码；字段渲染 4 行表格；变更渲染 changes.md | `artifacts/07-flow-tab.png` |
| 8 | 窗口拉窄到 1000px | Demo 等比缩小、pin 不错位 | 缩放从 38% 变为 25%；两个 pin 与元素实位的偏差 dx≈0.0004px、dy=0；鼠标实点导出按钮成功选中 `btn-export` | `artifacts/08-narrow.png` |
| 9 | 放宽到 1600px 看整体 | 结构完整、pin 对齐 | 缩放 67%，五区完整，pin 1/2 贴在两个按钮上，底栏显示 `btn-export` 五列内容 | `artifacts/09-final-wide.png` |

## 四、关键实现核对

- 画布是 iframe 加载 `/demo/index.html`，不是把 Demo 塞进外壳。
- 注入脚本同源运行：hover 轮廓、点击选中、`postMessage` 回传；锚点优先级 `data-pm-id > id > tag + nth-of-type`。
- 缩放：Demo 逻辑宽固定 1440，`transform: scale(画布宽 / 1440)`，高度按比例跟随，无横向滚动。
- 写回走 Vite `configureServer` 中间件 `/__pm/*`，路径限制在 `.pm/` 内；未安装 express / 数据库 / 额外后端。
- 端口固定 5174（`strictPort`）。
- 预置功能 `F-2026-1205-demo`，四类文件与 `annotations.json` 均有内容。

## 五、失败项与说明

| 项 | 说明 | 处理 |
| --- | --- | --- |
| ego 的 `page.click("@12")` 点击 iframe 内按钮未触发选中 | 该调用未产生可被捕获的点击（疑似缩放后坐标/框架动作差异），不是应用逻辑问题 | 改用 `page.evaluate` 派发真实 DOM click 验证通过；再用 `page.mouse.click` 按元素实际屏幕坐标点击，成功选中 `btn-export`，证明真实鼠标点击可用 |
| 流程 Tab 的 Mermaid 只渲染源码文本，未画成图形 | 本期不引入 mermaid 依赖，避免额外包 | 已渲染步骤表 + 连线列表 + Mermaid 源码；如需图形渲染作为后续项 |
| `npm install` 提示 esbuild postinstall 未被 allowScripts 覆盖 | npm 11 的脚本提示，不影响 Vite 启动 | 已实际启动成功，无报错 |

## 六、未验证 / 未做

- 未做多功能切换的真实数据验证（仅预置一个功能）。
- 明确不做：口令锁、评审页导出、部署、接口录制、页面地图、历史 diff、AI 调用、账号体系、评论、多主题、国际化、测试框架全家桶。
- ego-browser 提示有新版本（当前 0.6.3.17），未执行升级。

## 七、转发层补测（跨端口同源）

目的：真项目在 `5173`、工作台在 `5174` 时属于跨源，注入脚本拿不到 iframe 内部。现在加一层转发，让浏览器只看到一个门牌。

### 7.1 结构

```text
浏览器  http://127.0.0.1:5174/__pm/     ← 工作台外壳（Vite）
        http://127.0.0.1:5174/          ← 转发到目标项目（默认 5179）
目标    http://127.0.0.1:5179/          ← 假项目（独立进程，模拟真项目）
```

外壳与 iframe 同源（都在 5174），注入、`postMessage`、`contentWindow.__pmLocate` 全部可用。目标项目本身不需要任何改动。

### 7.2 结果

| # | 步骤 | 预期 | 实际 |
| --- | --- | --- | --- |
| 1 | `npm run dev` | 同时起 5179 假项目 + 5174 工作台 | 两个进程都起来，无报错 |
| 2 | `GET /__pm/` | 工作台外壳 200 | 200 |
| 3 | `GET /` | 返回假项目 HTML，并自动插入脚本 | 返回 200，`</body>` 前出现 `<script src="/__pm/pm-boot.js">` |
| 4 | `GET /__pm/pm-boot.js` | 200 | 200 |
| 5 | 真实鼠标点 iframe 内「+ 新建活动」 | 底栏出现五列 | 成功选中 `btn-create`，五列带出已有内容 |
| 6 | 改触发文案并保存 | 写入 `annotations.json` | 文件出现 `【代理验证】点击新建活动 V2` |
| 7 | 刷新 | pin 回到原按钮 | 2 个 pin；`btn-create` 的 pin `x=485.531`，元素计算值 `485.53125`，误差 < 0.001px |
| 8 | 顶栏改成 `127.0.0.1:5199` | 目标没起来要给出提示 | iframe 内显示「目标项目没有响应」+ 错误原因 |
| 9 | 改回 `127.0.0.1:5179` | 恢复 | 假项目重新加载，2 个 pin 回来 |
| 10 | `npm run build` | 构建通过 | `tsc --noEmit` + `vite build` 均通过，产物 `dist/` |

截图：`artifacts/10-proxy-reload.png`

### 7.3 已知边界

- 只转发 HTTP，目标项目的 HMR / WebSocket 没接；页面能开、能点，但改目标代码不会自动热更。
- 目标返回 gzip 的 HTML 不做注入（直接透传），Vite/Ice 本地 dev 默认不压缩，暂未遇到。
- 目标的重定向只有同源绝对地址会被改回相对路径，跳到外部域名不拦。

---

## 八、React 假项目复测（2026-12-05）

把假项目从静态 HTML 换成 `fixtures/demo-react/`（Vite + React 18）后复测。

| # | 步骤 | 预期 | 实际 |
| --- | --- | --- | --- |
| 1 | `tsc -p fixtures/demo-react/tsconfig.json` | 类型检查通过 | 通过 |
| 2 | `GET 5179/` | 返回 Vite HTML，挂载 React | 200，含 `/src/main.tsx` |
| 3 | 活动列表 → 工单中心 | 客户端切到 `/tickets` | 标题变「工单中心」，URL 为 `/tickets` |
| 4 | 新建工单并提交 | 列表新增一行 | 新增 `TK-20261205-0005`，toast 正确 |
| 5 | 打开详情 → 受理 | 状态变处理中 | 详情标签变「处理中」 |
| 6 | 工作台 `?target=.../tickets` | iframe 加载 React 工单页 | pathname `/tickets`，标题「工单中心」，4 行数据 |
| 7 | 点 iframe 内「+ 新建工单」 | 底栏五列 | 选中 `btn-new-ticket`，5 个输入框 |
| 8 | 刷新 | 旧标注 pin 仍能定位 React 按钮 | 1 个 pin，位置正常 |
| 9 | `npm run build` | 工作台构建通过 | `tsc --noEmit` + `vite build` 通过 |

---

## 九、悬浮球 + 气泡复测（2026-12-05）

按大王的五条反馈调整后复测：

1. 去掉「功能」下拉；
2. 去掉 Demo 地址框和「切换」；
3. 标注从底栏改成元素旁气泡；
4. 去掉无响应的「⋯」；
5. 评审模式不再作为独立页面入口，改成 Demo 页面右下角可拖动的「评」球，点开出现、关闭切回。

| # | 步骤 | 预期 | 实际 |
| --- | --- | --- | --- |
| 1 | `GET /__pm/pm-launcher.js` | 200 | 200，5.8 KB |
| 2 | 打开 `5179/tickets` | 右下角出现「评」球 | 出现，46px 圆形按钮 |
| 3 | 拖动「评」球 | 位置移动并记住，不打开评审 | 位置写入 localStorage；未打开 overlay |
| 4 | 点击「评」球 | 全屏评审层出现 | `#__pm_overlay` 出现，iframe 加载 `/__pm/?embed=1...` |
| 5 | 工作台顶栏 | 左侧名称，右侧缩放 Tab、编辑/评审 Tab、关闭 | 两组 Tab 在右上角，无百分比、无功能下拉、无地址框、无「⋯」 |
| 6 | 点「关闭」 | 评审层移除，回到 Demo | overlay 移除，「评」球重新显示 |
| 7 | 点 Demo 里的「+ 新建工单」 | 元素旁出现气泡，显示已有备注 | 气泡目标为「+ 新建工单」，显示触发/前置/反馈/跳转/异常，带「编辑 / 删除」 |
| 8 | 点搜索框（无备注） | 气泡直接进入编辑态 | 出现 textarea；输入并保存后切到查看态 |
| 9 | 刷新后再点同一元素 | 备注还在 | 从 `annotations.json` 读回并显示 |
| 10 | 删除备注 | 文件条目移除，pin 消失 | 删除成功，文件恢复为 3 条 |
| 11 | 切「评审」后点「+ 新建工单」 | 正常打开弹窗，不弹气泡 | 弹窗出现，无气泡 |
| 12 | 切回「编辑」再点搜索框 | 弹出气泡 | 气泡目标「搜索工单编号 / 标题」 |
| 13 | `npm run build` | 构建通过 | `tsc --noEmit` + `vite build` 通过 |

截图：

- `01-ball.png`：Demo 右下角悬浮球
- `02-review.png`：点开后三栏评审模式
- `04-note-in-review.png`：元素旁气泡查看备注

### 9.1 已知边界

- 「编辑」时点击元素是选中标注，不会触发 Demo 原按钮；顶栏切到「评审」即可正常操作。
- 评审壳与 Demo 必须同源（本地靠代理，线上建议放同一域名的 `/__pm/`），跨域定位未做。
- 打开评审模式会重新加载一次 Demo，未提交的表单内容会丢。

## 十、编辑 / 评审模式与落盘复测（2026-12-05）

按大王反馈，把「标注 / 浏览」改成「编辑 / 评审」，并确认编辑内容写到哪、刷新会不会丢。

| # | 步骤 | 预期 | 实际 |
| --- | --- | --- | --- |
| 1 | 打开工作台 | 顶栏显示「编辑 / 评审」，默认编辑 | 默认「编辑」，两组 Tab 在右上角 |
| 2 | 右栏直接改 PRD 文字 | textarea 可输入 | 可输入，`readOnly=false` |
| 3 | 停手 0.5 秒 | 写回 `prd.md` | `lab/.pm/features/F-2026-1205-ticket/prd.md` 出现测试标记 |
| 4 | 刷新页面 | 刚才的修改还在 | 从 `prd.md` 读回，内容还在 |
| 5 | 切到「评审」 | PRD 只读 | `readOnly=true`，输入无效 |
| 6 | 评审模式点「+ 新建工单」 | 正常打开弹窗，不弹备注气泡 | 弹窗出现，无气泡 |
| 7 | 切回「编辑」再点 Demo 元素 | 恢复可编辑、可写备注 | textarea 可输入，气泡正常弹出 |
| 8 | `npx tsc --noEmit` | 通过 | 通过 |
| 9 | `npm run build` | 通过 | `tsc --noEmit` + `vite build` 通过 |

测试写入的标记已还原，`prd.md` 保持干净。

### 10.1 存储方式

PRD 编辑不走 localStorage，直接写项目文件：

```text
lab/.pm/features/<功能id>/prd.md          PRD 正文
lab/.pm/features/<功能id>/annotations.json  元素备注
```

保存链路：

1. 右栏改字；
2. 停手 500ms 触发防抖；
3. 调本地 `/__pm/save`；
4. Vite 中间件写文件；
5. 刷新重新读文件，所以不会丢。

### 10.2 已知边界

- 改完不到 500ms 就关页面，最后一次可能没写进去；看到「PRD 已保存」再走。
- IDE 和页面同时改同一个 `prd.md`，后写的覆盖先写的。
- 纯静态上线后没有 `/__pm/save`，UI 编辑不会落盘；上线版要么接后端，要么只读。
- 目前只有 PRD 的 MD 走这套保存；流程、字段、变更还没有编辑入口。
