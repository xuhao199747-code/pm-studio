# 把「评」接进项目自己的 dev 页面（通用提示词）

换掉开头几个占位符就能直接给别的 Agent。适用于 Vite / Vue / Next.js / Nuxt / Ice.js 等。

```text
# 任务：把 PM Studio 的「评」入口内嵌到项目自己的开发页面

## 目标
打开项目自己的 dev 地址时，页面右下角直接出现「评」按钮；点击后在当前页面全屏打开 PM Studio 评审工作台，URL 不变、不跳转、不新开页面。
对外只有项目 dev 地址这一个入口。PM Studio 的服务端口只作为后台依赖，不给用户作为入口。

## 先填写（缺一项就先问，不要猜）
- 项目根目录：<PROJECT_ROOT>
- 项目 dev 地址（唯一入口）：<DEV_URL，例如 http://127.0.0.1:5173>
- PM Studio 安装目录：<PROJECT_ROOT>/.pm-studio
- PM Studio 服务地址（仅后台）：<PM_URL，例如 http://127.0.0.1:5180>
- feature id：<FEATURE_ID，例如 F-2026-1210-xxx>
- 技术栈：<React / Vue / Next.js / Nuxt / Ice.js / 其他>
- 是否允许修改根布局/入口文件：<是/否>

如果 PM Studio 尚未安装，先按 pm-studio skill 完成安装和初始化，再继续本任务。
PM Studio 版本必须 >= 2.4.6：2.4.6 之前标注层默认开启，会拦截页面点击，导致点了进不去二级页面。

## 硬性前提（不满足就先停下来说明）
1. DEV_URL 和 PM_URL 必须同协议（都 http 或都 https），否则浏览器会按混合内容拦截 iframe。
2. PM_URL 必须能被当前浏览器直接访问，且响应头不能带 X-Frame-Options: DENY/SAMEORIGIN，
   也不能有 frame-ancestors 限制，否则「评」打不开。
3. PM Studio 服务只在本机/内网作为后台依赖，交付话术里不能出现它的地址。
   如果 PM 服务自己也提供带「评」的入口页，那只是后台自检页，不要给用户。

## 原理（避免重复造轮子）
PM Studio 服务已经提供：
- /__pm/pm-launcher.js：创建右下角「评」按钮，点击后创建 #__pm_overlay iframe
- /__pm/pm-boot.js：工作台内目标页的标注层，由 PM Studio 代理自动注入
- /__pm/：评审工作台

所以项目侧只需要注入一个 script：
src = <PM_URL>/__pm/pm-launcher.js
data-workbench = <PM_URL>
data-target = window.location.origin
data-feature = <FEATURE_ID>

pm-launcher 自带保护：
- 在 iframe 内（window.self !== window.top）自动 return
- window.__pmLauncherMounted 防重复
- 点击后 iframe 地址为 <PM_URL>/__pm/?embed=1&feature=...&target=当前页URL
- Esc 或工作台内关闭按钮可退出
因此不需要你实现按钮、弹层、关闭逻辑。

不要在项目页注入 pm-boot。它由 PM Studio 代理自动注入；
项目侧重复注入会叠一套标注层，重新引入「点击被拦截」的问题。

## 实现要求
1. 只在开发环境注入；生产构建和线上环境不能出现「评」。
2. 注入位置按技术栈选择，放在应用外壳层，不要塞进某个业务组件：
   - 有可控 HTML 模板（Vite index.html、Vue public/index.html、Next _document、Nuxt app.html 等）：直接加 script 标签。
   - HTML 模板不可控的 SPA（例如 Ice.js ssr:false）：在根布局/根组件的 useEffect / onMounted 里动态 append script，确保 document.body 已存在。
   - SSR 项目只在客户端挂载后执行，禁止在服务端渲染阶段访问 document。
   - 不要假设自定义 document 文件一定生效，先验证实际返回的 HTML。
3. 幂等：如果已存在 #__pm_launcher 或 src 包含 pm-launcher.js 的 script，直接跳过。
4. data-target 使用 window.location.origin，让 launcher 自动带当前 path/search/hash，任意路由都能评审。
5. 地址、端口、feature id 抽成常量或环境变量，不要散落在多处。
6. PM Studio 没启动时按钮不出现即可，不能阻塞项目页面；
   script 的 error 回调里 console.warn 一行「先启动 .pm-studio/app，再刷新」，不要抛异常。
7. 不新建第二个入口页，不改 PM Studio 安装包源码，不改业务功能和视觉样式。

## 已知限制（写进交付说明，不要让用户以为坏了）
- 评审里的预览页是由 PM Studio 源代理出来的，项目存在 localStorage 里的登录态在评审里读不到，
  会显示未登录状态；登录态放 cookie 的项目不受影响。
- 生产包里可能仍能搜到 "pm-launcher.js" 这个字符串常量（打包器不一定剔除），
  只要运行时没有插入 script、页面上没有按钮，就符合要求。

## 参考实现（React，Vue 用 onMounted 同理）
const PM_URL = "<PM_URL>"
const PM_FEATURE = "<FEATURE_ID>"
const PM_ENABLED = import.meta.env.DEV   // 非 Vite 改成项目可靠的开发态判断

function mountPmStudio() {
  if (!PM_ENABLED) return
  if (
    document.getElementById("__pm_launcher") ||
    document.querySelector('script[src*="pm-launcher.js"]')
  ) return
  if (!document.body) return

  const script = document.createElement("script")
  script.src = `${PM_URL}/__pm/pm-launcher.js`
  script.dataset.workbench = PM_URL
  script.dataset.target = window.location.origin
  script.dataset.feature = PM_FEATURE
  script.addEventListener("error", () => {
    console.warn("[pm-studio] 评审服务未启动，先启动 .pm-studio/app 再刷新")
  })
  document.body.appendChild(script)
}

useEffect(() => {
  mountPmStudio()
}, [])

## 验收（必须实测，逐条给证据）
- 打开 <DEV_URL> 的任意业务路由，右下角出现且只出现一个「评」。
- 点击后 URL 不变，出现全屏评审工作台，iframe src 指向 <PM_URL>/__pm/?embed=1&feature=...&target=...。
- Esc 或工作台内「关闭」能退出，页面恢复正常。
- 刷新页面后仍然可用，不会重复出现按钮。
- 从项目页能点进二级页面，正常跳转，不被标注层拦截。
- 生产构建/预览产物里页面没有「评」，也没有 pm-launcher 的 script 标签。
- 类型检查、lint、构建通过；浏览器实测并截图。

## 交付回复
只给用户 <DEV_URL> 一个地址，说明 PM Studio 端口只是后台服务、不是入口。
说明改了哪个文件、PM Studio 版本、验证结果、已知限制（localStorage 登录态）和截图。
不要提交或 push，除非用户明确要求。
```
