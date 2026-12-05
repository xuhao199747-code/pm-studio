# 标注模块

## 一、定位

元素说明不是第三种文档，而是把流程步骤钉到一个具体 DOM 元素的「指针」：

- 流程说「谁先谁后」；
- 字段说「有哪些词、什么状态」；
- 元素说明说「这一步，就是屏幕上这个东西」。

标注可以不写。只有需要精确定位、或单句自然语言说不清时才用。

## 二、锚点规则（禁止像素坐标）

优先级从高到低：

```text
data-pm-id  >  id  >  tag + nth-of-type 路径
```

- 首选 `data-pm-id`，改代码时顺手补上，保证长期稳定。
- 没有 `data-pm-id` 时用 `id`。
- 都没有时生成 `tag > tag:nth-of-type(n) > ...` 路径。
- **不允许**用 `{x, y}` 像素坐标做锚点，布局一变就会错位。

## 三、annotations.json 形态

```json
[
  {
    "id": "ann-1",
    "anchor": { "kind": "data-pm-id", "value": "btn-export" },
    "elementLabel": "btn-export",
    "step": "s3",
    "trigger": "点击导出",
    "precondition": "已勾选至少 1 条",
    "feedback": "按钮 loading，完成后 toast",
    "jump": "停留当前页",
    "exception": "无权限提示",
    "note": "可选。新标注优先写这一段自由文本，旧五段字段保留兼容。",
    "updatedAt": "2026-12-05T00:00:00.000Z"
  }
]
```

新标注只强制写 `note`；`step/trigger/precondition/feedback/jump/exception`
为兼容旧数据保留，没有就写空字符串。

## 四、工作台怎么配合

工作台是可选的，不是使用本 skill 的前提。项目里有 `workbench/` 时：

1. 外壳用 iframe 加载 Demo（同源），真实项目只替换 iframe 的 `src`。
2. 注入脚本在 iframe 内运行：
   - hover 显示元素轮廓；
   - 点击捕获选中，阻止业务默认行为；
   - 通过 `postMessage` 把 `{ anchor, tag, label, text }` 发给父窗口；
   - 顶栏「编辑 / 评审」通过 `postMessage` 切换；评审态不拦截点击。
3. 父窗口收到选中后，在元素旁边弹出说明气泡，不占用底栏：
   - 没写过：直接显示输入框和「保存」；
   - 写过：先显示备注内容，点「编辑」再改，点「删除」移除。
4. 保存写回 `.pm/features/<功能id>/annotations.json`。
5. 刷新后按锚点重新定位元素，pin 必须还在原位置；点 pin 可以再次查看备注。

没有工作台时，直接维护 `annotations.json` 即可。

## 五、硬约束

- 不侵入 Demo 业务代码；接入时只加一个 `<script>` 悬浮球入口，移除时删掉它。
- 锚点缺失但元素会被频繁改动时，先补 `data-pm-id` 再标注。
- 未挂到流程步骤的标注进入变更模块的「未归类标注」，不允许静默丢失。
- 标注是可选动作，不设必填门槛。
