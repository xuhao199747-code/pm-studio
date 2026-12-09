import {
  findSection,
  replaceSection,
  type CatalogFunction,
  type CatalogPrd,
  type FieldDef,
  type FlowDoc,
  type FlowNode
} from './pm'

export type CapabilitySource = 'auto' | 'manual'

export interface CapabilityValue {
  value: string
  source: CapabilitySource
  evidence?: string
}

export type CapabilityFieldKey =
  | 'supports'
  | 'trigger'
  | 'precondition'
  | 'feedback'
  | 'jump'
  | 'exception'

export interface CapabilityAnnotation {
  id?: string
  anchor: string
  elementLabel?: string
  step?: string
  flowId?: string
  supports?: CapabilityValue
  trigger?: CapabilityValue
  precondition?: CapabilityValue
  feedback?: CapabilityValue
  jump?: CapabilityValue
  exception?: CapabilityValue
  updatedAt?: string
}

export const CAPABILITY_FIELDS: {
  key: CapabilityFieldKey
  label: string
}[] = [
  { key: 'supports', label: '支持' },
  { key: 'trigger', label: '触发' },
  { key: 'precondition', label: '前置' },
  { key: 'feedback', label: '反馈' },
  { key: 'exception', label: '异常' },
  { key: 'jump', label: '去向' }
]

type CapabilityText = Partial<Record<CapabilityFieldKey | 'label', string>>

const TICKET_SEEDS: Record<string, CapabilityText> = {
  'ticket-page-title': {
    label: '工单中心标题',
    supports: '工单总览与列表入口',
    trigger: '进入工单中心',
    precondition: '已登录，且属于当前空间',
    feedback: '加载按更新时间倒序的工单列表',
    jump: '进入 FLOW-000 总流程',
    exception: '加载失败时显示错误文案和「重试」'
  },
  'ticket-search': {
    label: '搜索框',
    supports: '按工单编号或标题搜索',
    trigger: '输入关键词',
    precondition: '已进入工单列表',
    feedback: '300ms 后过滤列表',
    jump: 'FLOW-001 q1 → q4',
    exception: '无结果时显示「没有匹配的工单」和「清空筛选」'
  },
  'filter-status': {
    label: '状态筛选',
    supports: '全部 / 待受理 / 处理中 / 待确认 / 已关闭',
    trigger: '选择状态',
    precondition: '已进入工单列表',
    feedback: '与关键词、优先级按「且」组合刷新列表',
    jump: 'FLOW-002 f1 → f3',
    exception: '加载失败时保留筛选条件并提供重试'
  },
  'filter-priority': {
    label: '优先级筛选',
    supports: '全部 / 高 / 中 / 低',
    trigger: '选择优先级',
    precondition: '已进入工单列表',
    feedback: '与关键词、状态按「且」组合刷新列表',
    jump: 'FLOW-002 f1 → f3',
    exception: '加载失败时保留筛选条件并提供重试'
  },
  'ticket-table': {
    label: '工单表格',
    supports: '查看编号、标题、类型、优先级、状态、处理人和更新时间',
    trigger: '浏览列表或滚动加载',
    precondition: '已进入工单列表且有查看权限',
    feedback: '每页 20 条，滚动到底加载下一页',
    jump: '可进入 FLOW-003 打开详情',
    exception: '加载失败显示错误文案和「重试」'
  },
  'ticket-row-TK-20261205-0001': {
    label: '工单行',
    supports: '打开该工单详情',
    trigger: '点击工单行',
    precondition: '有该工单查看权限',
    feedback: '右侧详情抽屉打开',
    jump: 'FLOW-003 r1 → r3',
    exception: '无权访问返回 403'
  },
  'ticket-row-TK-20261205-0002': {
    label: '工单行',
    supports: '打开该工单详情',
    trigger: '点击工单行',
    precondition: '有该工单查看权限',
    feedback: '右侧详情抽屉打开',
    jump: 'FLOW-003 r1 → r3',
    exception: '无权访问返回 403'
  },
  'ticket-row-TK-20261205-0003': {
    label: '工单行',
    supports: '打开该工单详情',
    trigger: '点击工单行',
    precondition: '有该工单查看权限',
    feedback: '右侧详情抽屉打开',
    jump: 'FLOW-003 r1 → r3',
    exception: '无权访问返回 403'
  },
  'ticket-row-TK-20261204-0007': {
    label: '工单行',
    supports: '打开该工单详情',
    trigger: '点击工单行',
    precondition: '有该工单查看权限',
    feedback: '右侧详情抽屉打开',
    jump: 'FLOW-003 r1 → r3',
    exception: '无权访问返回 403'
  },
  'ticket-detail': {
    label: '详情抽屉',
    supports: '查看工单完整信息、处理记录和可用操作',
    trigger: '点击工单行',
    precondition: '详情已加载，且当前用户有查看权限',
    feedback: '展示状态、基本信息、时间线和底部操作区',
    jump: 'FLOW-003 r3',
    exception: '无权限返回 403，不展示任何字段'
  },
  'detail-status': {
    label: '状态标签',
    supports: '展示当前工单状态',
    trigger: '打开详情或状态变化',
    precondition: '详情已加载',
    feedback: '按待受理、处理中、待确认、已关闭着色',
    jump: '随 FLOW-005 状态流转更新',
    exception: '状态未知时显示原始值，不自动猜测'
  },
  'detail-actions': {
    label: '详情操作区',
    supports: '按当前状态和角色展示可执行按钮',
    trigger: '查看详情底部',
    precondition: '当前用户对工单有操作权限',
    feedback: '只显示当前状态允许的操作',
    jump: 'FLOW-005 d1 → d6',
    exception: '非法操作被拒绝并提示当前状态不支持'
  },
  'action-accept': {
    label: '受理按钮',
    supports: '受理并指派处理人',
    trigger: '点击「受理」',
    precondition: '状态=待受理，当前用户是处理人',
    feedback: '状态变为处理中，处理人=当前操作人，新增受理记录',
    jump: 'FLOW-005 d1 → d2',
    exception: '他人已受理时提示「工单已被 X 受理」并刷新详情'
  },
  'detail-note': {
    label: '处理说明',
    supports: '填写 10–1000 字处理说明',
    trigger: '输入处理说明',
    precondition: '状态=处理中，准备解决',
    feedback: '解决成功后写入处理记录',
    jump: 'FLOW-005 d3',
    exception: '不足 10 字阻止提交；网络失败保留内容'
  },
  'action-resolve': {
    label: '解决按钮',
    supports: '提交处理说明并解决工单',
    trigger: '点击「解决」',
    precondition: '状态=处理中，且处理说明 10–1000 字',
    feedback: '状态变为待确认，新增解决记录',
    jump: 'FLOW-005 d3 → d4',
    exception: '网络失败保留内容、状态不变，允许重试'
  },
  'action-reject': {
    label: '打回按钮',
    supports: '把待确认工单打回处理中',
    trigger: '点击「打回」',
    precondition: '状态=待确认，当前用户是提交人或管理员',
    feedback: '状态回到处理中，新增打回记录',
    jump: 'FLOW-005 d5 → d3',
    exception: '非提交人不可见，直接调用被拒绝'
  },
  'action-close': {
    label: '确认关闭按钮',
    supports: '确认关闭工单',
    trigger: '点击「确认关闭」',
    precondition: '状态=待确认，当前用户是提交人或管理员',
    feedback: '状态变为已关闭，写入关闭时间',
    jump: 'FLOW-005 d5 → d6',
    exception: '非提交人不可见，直接调用被拒绝'
  },
  'action-reopen': {
    label: '重新打开按钮',
    supports: '关闭后 7 天内重新打开',
    trigger: '点击「重新打开」',
    precondition: '状态=已关闭，且关闭未超过 7 天',
    feedback: '状态回到处理中，新增重新打开记录',
    jump: 'FLOW-005 d6 → d3',
    exception: '超过 7 天提示新建工单'
  },
  'btn-new-ticket': {
    label: '新建工单按钮',
    supports: '打开新建工单弹窗',
    trigger: '点击「新建工单」',
    precondition: '已登录且有新建工单权限',
    feedback: '弹出新建工单弹窗，提交人自动带入',
    jump: 'FLOW-004 c1 → c2',
    exception: '无新建权限时入口不可见'
  },
  'modal-new-ticket': {
    label: '新建工单弹窗',
    supports: '录入标题、描述、工单类型和优先级',
    trigger: '点击「新建工单」',
    precondition: '已登录且有新建工单权限',
    feedback: '弹窗打开，提交人自动带入',
    jump: 'FLOW-004 c1 → c2',
    exception: '无新建权限时入口不可见，提交被拒绝'
  },
  'field-title': {
    label: '标题输入',
    supports: '必填，2–60 字，去除首尾空格',
    trigger: '输入标题',
    precondition: '新建工单弹窗已打开',
    feedback: '输入后清除当前字段错误提示',
    jump: 'FLOW-004 c2 → c3',
    exception: '少于 2 字或超过 60 字时提示，不提交'
  },
  'field-desc': {
    label: '描述输入',
    supports: '必填，10–2000 字',
    trigger: '输入问题描述',
    precondition: '新建工单弹窗已打开',
    feedback: '输入后清除当前字段错误提示',
    jump: 'FLOW-004 c2 → c3',
    exception: '少于 10 字或超过 2000 字时提示，不提交'
  },
  'field-type': {
    label: '工单类型',
    supports: '故障 / 咨询 / 需求 / 其他，默认「咨询」',
    trigger: '选择工单类型',
    precondition: '新建工单弹窗已打开',
    feedback: '选中项立即保留在表单里',
    jump: 'FLOW-004 c2 → c3',
    exception: '只接受枚举值，非法值提交被拒绝'
  },
  'field-priority': {
    label: '优先级',
    supports: '高 / 中 / 低，默认「中」',
    trigger: '选择优先级',
    precondition: '新建工单弹窗已打开',
    feedback: '选中项立即保留在表单里',
    jump: 'FLOW-004 c2 → c3',
    exception: '只接受枚举值，非法值提交被拒绝'
  },
  'btn-submit-ticket': {
    label: '提交按钮',
    supports: '校验并提交新建工单',
    trigger: '点击「提交」',
    precondition: '表单已填写，且当前用户有新建权限',
    feedback: '生成编号，弹窗关闭，列表置顶并高亮新工单',
    jump: 'FLOW-004 c2 → c5',
    exception: '校验失败 / 重复提交 / 编号失败时保留内容并提示'
  },
  'btn-cancel-ticket': {
    label: '取消按钮',
    supports: '关闭弹窗且不创建工单',
    trigger: '点击「取消」',
    precondition: '新建工单弹窗已打开',
    feedback: '弹窗关闭，回到工单列表',
    jump: '留在当前列表',
    exception: '已填内容不保留'
  }
}

const FIELD_ANCHORS: Record<string, string> = {
  'field-title': '标题',
  'field-desc': '描述',
  'field-type': '工单类型',
  'field-priority': '优先级',
  'detail-note': '处理说明'
}

function clean(value?: string) {
  return (value || '').replace(/\s+/g, ' ').trim()
}

function sectionBullets(text: string, title: string): string {
  const lines = text.split('\n')
  const start = lines.findIndex(
    (line) => /^#{4,6}\s+/.test(line) && line.includes(title)
  )
  if (start < 0) return ''
  const level = (lines[start].match(/^#+/) || [''])[0].length
  const values: string[] = []
  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index]
    const heading = line.match(/^(#{2,6})\s+/)
    if (heading && heading[1].length <= level) break
    const bullet = line.match(/^-\s+(.+)$/)
    if (bullet) values.push(clean(bullet[1]))
  }
  return values.slice(0, 3).join('；')
}

function firstValue(value: any): CapabilityValue | undefined {
  if (!value) return undefined
  if (typeof value === 'string') {
    const text = clean(value)
    return text
      ? { value: text, source: 'manual' }
      : undefined
  }
  if (typeof value === 'object' && typeof value.value === 'string') {
    return {
      value: clean(value.value),
      source: value.source === 'manual' ? 'manual' : 'auto',
      evidence: typeof value.evidence === 'string' ? value.evidence : undefined
    }
  }
  return undefined
}

export function parseAnnotations(raw: string): CapabilityAnnotation[] {
  try {
    const data = JSON.parse(raw)
    const rows = Array.isArray(data)
      ? data
      : Array.isArray(data?.annotations)
        ? data.annotations
        : []
    return rows
      .map((item: any) => {
        const anchor =
          typeof item?.anchor === 'string'
            ? item.anchor
            : item?.anchor?.kind === 'data-pm-id'
              ? String(item.anchor.value || '')
              : ''
        if (!anchor) return null
        return {
          id: typeof item.id === 'string' ? item.id : undefined,
          anchor,
          elementLabel:
            typeof item.elementLabel === 'string'
              ? item.elementLabel
              : undefined,
          step: typeof item.step === 'string' ? item.step : undefined,
          flowId: typeof item.flowId === 'string' ? item.flowId : undefined,
          supports: firstValue(item.supports),
          trigger: firstValue(item.trigger),
          precondition: firstValue(item.precondition),
          feedback: firstValue(item.feedback),
          jump: firstValue(item.jump),
          exception: firstValue(item.exception),
          updatedAt:
            typeof item.updatedAt === 'string' ? item.updatedAt : undefined
        } as CapabilityAnnotation
      })
      .filter(
        (item: CapabilityAnnotation | null): item is CapabilityAnnotation =>
          !!item
      )
  } catch {
    return []
  }
}

function findNode(
  flows: FlowDoc[],
  anchor: string
): { node: FlowNode; flow: FlowDoc } | null {
  const hits: { node: FlowNode; flow: FlowDoc }[] = []
  for (const flow of flows) {
    const node = flow.nodes.find((item) => item.anchors?.includes(anchor))
    if (node) hits.push({ node, flow })
  }
  hits.sort((a, b) => {
    const aMain = a.flow.id === 'FLOW-000' ? 1 : 0
    const bMain = b.flow.id === 'FLOW-000' ? 1 : 0
    if (aMain !== bMain) return aMain - bMain
    return (a.node.anchors?.length || 0) - (b.node.anchors?.length || 0)
  })
  return hits[0] || null
}

function nextNodeName(flow: FlowDoc, nodeId: string): string {
  const nextId = flow.edges.find((edge) => edge.from === nodeId)?.to
  return clean(flow.nodes.find((node) => node.id === nextId)?.name)
}

function fieldForAnchor(anchor: string, fields: FieldDef[]) {
  const name = FIELD_ANCHORS[anchor]
  return name ? fields.find((field) => field.name === name) : undefined
}

function prettyAnchor(anchor: string) {
  return anchor
    .replace(/^ticket-/, '')
    .replace(/^field-/, '')
    .replace(/^action-/, '')
    .replace(/^btn-/, '')
    .replace(/-/g, ' ')
}

function autoCapability(input: {
  anchor: string
  fn?: CatalogFunction
  node?: FlowNode
  flow?: FlowDoc
  sectionText: string
  fields: FieldDef[]
}): CapabilityAnnotation {
  const { anchor, fn, node, flow, sectionText, fields } = input
  const seed = TICKET_SEEDS[anchor] || {}
  const field = fieldForAnchor(anchor, fields)
  const nodeName = clean(node?.name)
  const evidence = [
    fn?.section ? `prd#${fn.section}` : '',
    flow?.id && node?.id ? `${flow.id} ${node.id}` : ''
  ]
    .filter(Boolean)
    .join(' / ')
  const genericSupports = field
    ? [
        field.required === '是' ? '必填' : '选填',
        field.enum ? `可选 ${field.enum}` : '',
        field.validation || '',
        field.default ? `默认 ${field.default}` : ''
      ]
        .filter(Boolean)
        .join('；')
    : nodeName || `属于${fn?.title || '当前功能'}`
  const trigger =
    anchor.startsWith('btn-') || anchor.startsWith('action-')
      ? '点击'
      : anchor.startsWith('field-') || anchor === 'ticket-search'
        ? '输入或修改'
        : anchor.startsWith('filter-')
          ? '选择'
          : anchor.startsWith('ticket-row-')
            ? '点击工单行'
            : node?.type === 'page'
              ? '进入页面'
              : '浏览或等待状态变化'
  const feedback =
    (flow && node ? nextNodeName(flow, node.id) : '') ||
    nodeName ||
    `更新${fn?.title || '当前功能'}`
  const precondition =
    seed.precondition ||
    sectionBullets(sectionText, '前置条件') ||
    '无额外前置条件'
  const exception =
    seed.exception ||
    sectionBullets(sectionText, '异常与边界') ||
    'PRD 未单独说明'

  return {
    anchor,
    elementLabel: seed.label || nodeName || prettyAnchor(anchor),
    step: node?.id,
    flowId: flow?.id,
    supports: {
      value: seed.supports || genericSupports,
      source: 'auto',
      evidence
    },
    trigger: {
      value: seed.trigger || trigger,
      source: 'auto',
      evidence
    },
    precondition: {
      value: precondition,
      source: 'auto',
      evidence
    },
    feedback: {
      value: seed.feedback || feedback,
      source: 'auto',
      evidence
    },
    jump: {
      value:
        seed.jump ||
        (flow?.id && node?.id ? `${flow.id} ${node.id}` : '留在当前页面'),
      source: 'auto',
      evidence
    },
    exception: {
      value: exception,
      source: 'auto',
      evidence
    }
  }
}

function mergeField(
  auto: CapabilityValue | undefined,
  saved: CapabilityValue | undefined
): CapabilityValue | undefined {
  if (saved?.source === 'manual') return saved
  return auto || saved
}

export function buildCapabilities(input: {
  prd: CatalogPrd | null
  flows: FlowDoc[]
  fields: FieldDef[]
  prdText: string
  saved: CapabilityAnnotation[]
}): CapabilityAnnotation[] {
  const { prd, flows, fields, prdText, saved } = input
  if (!prd) return []
  const anchors = Array.from(
    new Set([
      ...(prd.anchors || []),
      ...(prd.functions || []).flatMap((fn) => fn.anchors || [])
    ])
  )
  const savedMap = new Map(saved.map((item) => [item.anchor, item]))

  return anchors.map((anchor) => {
    const located = findNode(flows, anchor)
    const fn =
      prd.functions?.find((item) => item.anchors?.includes(anchor)) ||
      prd.functions?.find((item) => item.flowId === located?.flow.id)
    const section = fn?.section
      ? findSection(prdText, fn.section)?.content || ''
      : ''
    const auto = autoCapability({
      anchor,
      fn,
      node: located?.node,
      flow: located?.flow,
      sectionText: section,
      fields
    })
    const older = savedMap.get(anchor)
    return {
      ...auto,
      id: older?.id,
      elementLabel: auto.elementLabel,
      step: located?.node.id || older?.step || auto.step,
      flowId: located?.flow.id || older?.flowId || auto.flowId,
      supports: mergeField(auto.supports, older?.supports),
      trigger: mergeField(auto.trigger, older?.trigger),
      precondition: mergeField(auto.precondition, older?.precondition),
      feedback: mergeField(auto.feedback, older?.feedback),
      jump: mergeField(auto.jump, older?.jump),
      exception: mergeField(auto.exception, older?.exception),
      updatedAt: older?.updatedAt
    }
  })
}

export function patchCapability(
  rows: CapabilityAnnotation[],
  anchor: string,
  fields: Partial<Record<CapabilityFieldKey, string>>
): CapabilityAnnotation[] {
  const now = new Date().toISOString()
  const existing = rows.find((item) => item.anchor === anchor)
  const base: CapabilityAnnotation = existing || {
    id: `cap-${Date.now().toString(36)}`,
    anchor
  }
  const next: CapabilityAnnotation = {
    ...base,
    updatedAt: now
  }
  for (const [key, value] of Object.entries(fields)) {
    if (!CAPABILITY_FIELDS.some((field) => field.key === key)) continue
    next[key as CapabilityFieldKey] = {
      value: String(value || ''),
      source: 'manual',
      evidence: `手改 · ${now.slice(0, 10)}`
    }
  }
  return [...rows.filter((item) => item.anchor !== anchor), next]
}

function escapeCell(value?: string) {
  return clean(value).replace(/\|/g, '\\|') || '-'
}

export function capabilityBlockMarkdown(
  anchors: string[],
  capabilities: CapabilityAnnotation[]
): string {
  const map = new Map(capabilities.map((item) => [item.anchor, item]))
  const items = anchors
    .map((anchor) => map.get(anchor))
    .filter((item): item is CapabilityAnnotation => !!item)
  const head =
    '| 元素 | 支持什么 | 触发 | 前置 | 反馈 | 异常 | 步骤 |\n' +
    '| --- | --- | --- | --- | --- | --- | --- |'
  const rows = items.map((item) => {
    const name = `${item.elementLabel || item.anchor} \`${item.anchor}\``
    return `| ${escapeCell(name)} | ${escapeCell(
      item.supports?.value
    )} | ${escapeCell(item.trigger?.value)} | ${escapeCell(
      item.precondition?.value
    )} | ${escapeCell(item.feedback?.value)} | ${escapeCell(
      item.exception?.value
    )} | ${escapeCell(item.step)} |`
  })
  return [
    '<!-- pm:capabilities:start -->',
    '#### 元素能力',
    '',
    ...(items.length ? [head, ...rows] : ['_还没有元素能力卡_']),
    '<!-- pm:capabilities:end -->'
  ].join('\n')
}

export function stripCapabilityBlocks(markdown: string) {
  return markdown
    .replace(
      /<!-- pm:capabilities:start -->[\s\S]*?<!-- pm:capabilities:end -->\n?/g,
      ''
    )
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function updateCapabilityBlock(
  markdown: string,
  sectionTitle: string | undefined,
  block: string
): string {
  if (!sectionTitle) return markdown
  const section = findSection(markdown, sectionTitle)
  if (!section) return markdown
  const start = section.content.indexOf('<!-- pm:capabilities:start -->')
  const endMarker = '<!-- pm:capabilities:end -->'
  let content = section.content
  if (start >= 0) {
    const end = content.indexOf(endMarker, start)
    if (end >= 0) {
      content = [
        content.slice(0, start).replace(/\s+$/, ''),
        block,
        content.slice(end + endMarker.length).replace(/^\s+/, '')
      ]
        .filter(Boolean)
        .join('\n\n')
    } else {
      content = `${content.replace(/\s+$/, '')}\n\n${block}`
    }
  } else {
    content = `${content.replace(/\s+$/, '')}\n\n${block}`
  }
  return replaceSection(markdown, section, content)
}

export function withAllCapabilityBlocks(
  markdown: string,
  prd: CatalogPrd | null,
  capabilities: CapabilityAnnotation[]
) {
  if (!prd?.functions?.length) return markdown
  let next = markdown
  for (const fn of prd.functions) {
    const anchors = fn.anchors || []
    if (!anchors.length || !fn.section) continue
    next = updateCapabilityBlock(
      next,
      fn.section,
      capabilityBlockMarkdown(anchors, capabilities)
    )
  }
  return next
}

export function capabilityPayload(capabilities: CapabilityAnnotation[]) {
  const map: Record<
    string,
    {
      label: string
      step: string
      fields: Record<string, { value: string; source: CapabilitySource }>
    }
  > = {}
  for (const item of capabilities) {
    const fields: Record<
      string,
      { value: string; source: CapabilitySource }
    > = {}
    for (const field of CAPABILITY_FIELDS) {
      const value = item[field.key]
      if (value?.value) {
        fields[field.key] = {
          value: value.value,
          source: value.source
        }
      }
    }
    map[item.anchor] = {
      label: item.elementLabel || item.anchor,
      step: item.step || '',
      fields
    }
  }
  return map
}
