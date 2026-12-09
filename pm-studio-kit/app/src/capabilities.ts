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

function clean(value?: string) {
  return (value || '').replace(/\s+/g, ' ').trim()
}

function sectionBullets(text: string, title: string): string {
  const lines = text.split('\n')
  const label = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const start = lines.findIndex(
    (line) =>
      (/^#{2,6}\s+/.test(line) && line.includes(title)) ||
      new RegExp(`^${label}\\s*[：:]?\\s*$`).test(line.trim())
  )
  if (start < 0) return ''
  const isHeading = /^#{2,6}\s+/.test(lines[start])
  const level = isHeading
    ? (lines[start].match(/^#+/) || [''])[0].length
    : 0
  const values: string[] = []
  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index].trim()
    const heading = line.match(/^(#{2,6})\s+/)
    if (isHeading && heading && heading[1].length <= level) break
    if (!isHeading && heading) break
    const bullet = line.match(/^-\s+(.+)$/)
    if (bullet) {
      values.push(clean(bullet[1]))
      continue
    }
    if (values.length > 0) break
    if (/^[\u4e00-\u9fa5A-Za-z][^：:]{0,12}[：:]\s*$/.test(line)) break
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
    const isOverview = (flow: FlowDoc) =>
      flow.feature === 'main' ||
      /总流程|整体流程|主流程/.test(flow.title) ||
      flow.id === 'FLOW-000'
    const aMain = isOverview(a.flow) ? 1 : 0
    const bMain = isOverview(b.flow) ? 1 : 0
    if (aMain !== bMain) return aMain - bMain
    return (a.node.anchors?.length || 0) - (b.node.anchors?.length || 0)
  })
  return hits[0] || null
}

function nextNodeName(flow: FlowDoc, nodeId: string): string {
  const nextId = flow.edges.find((edge) => edge.from === nodeId)?.to
  return clean(flow.nodes.find((node) => node.id === nextId)?.name)
}

function fieldForAnchor(anchor: string, label: string, fields: FieldDef[]) {
  const target = clean(label)
  if (target) {
    const exact = fields.find((field) => clean(field.name) === target)
    if (exact) return exact
    const related = fields.find(
      (field) =>
        clean(field.name) &&
        (target.includes(clean(field.name)) ||
          clean(field.name).includes(target))
    )
    if (related) return related
  }
  const slug = anchor
    .replace(/^(field|input|select|filter|search)-/, '')
    .replace(/[-\s]/g, '')
    .toLowerCase()
  if (!slug) return undefined
  return fields.find(
    (field) =>
      clean(field.name).replace(/\s/g, '').toLowerCase() === slug
  )
}

function prettyAnchor(anchor: string) {
  return anchor
    .replace(
      /^(field|input|select|filter|search|action|button|btn|page|row|list|table|modal|detail|card|tab|item)-/,
      ''
    )
    .replace(/-/g, ' ')
    .trim()
}

function autoCapability(input: {
  anchor: string
  label?: string
  fn?: CatalogFunction
  node?: FlowNode
  flow?: FlowDoc
  sectionText: string
  fields: FieldDef[]
}): CapabilityAnnotation {
  const { anchor, label, fn, node, flow, sectionText, fields } = input
  const field = fieldForAnchor(anchor, label || '', fields)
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
    anchor.startsWith('btn-') ||
    anchor.startsWith('button-') ||
    anchor.startsWith('action-')
      ? '点击'
      : anchor.startsWith('field-') ||
          anchor.startsWith('input-') ||
          anchor.startsWith('select-') ||
          anchor.startsWith('search-')
        ? '输入或修改'
        : anchor.startsWith('filter-')
          ? '选择'
          : anchor.startsWith('row-') ||
              anchor.startsWith('item-') ||
              anchor.includes('-row-')
            ? '点击该行或该条'
            : node?.type === 'page'
              ? '进入页面'
              : '浏览或等待状态变化'
  const nextName = flow && node ? nextNodeName(flow, node.id) : ''
  const feedback =
    nextName || nodeName || `更新${fn?.title || '当前功能'}`
  const precondition =
    sectionBullets(sectionText, '前置条件') || '无额外前置条件'
  const exception =
    sectionBullets(sectionText, '异常与边界') || 'PRD 未单独说明'

  return {
    anchor,
    elementLabel: clean(label) || nodeName || prettyAnchor(anchor),
    step: node?.id,
    flowId: flow?.id,
    supports: {
      value: genericSupports,
      source: 'auto',
      evidence
    },
    trigger: {
      value: trigger,
      source: 'auto',
      evidence
    },
    precondition: {
      value: precondition,
      source: 'auto',
      evidence
    },
    feedback: {
      value: feedback,
      source: 'auto',
      evidence
    },
    jump: {
      value: nextName ? `进入「${nextName}」` : '留在当前页面',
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
  return saved?.value ? saved : auto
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
      label: savedMap.get(anchor)?.elementLabel,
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
      elementLabel: older?.elementLabel || auto.elementLabel,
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
    '| 元素 | 支持什么 | 触发 | 前置 | 反馈 | 异常 |\n' +
    '| --- | --- | --- | --- | --- | --- |'
  const seen = new Set<string>()
  const rows = items
    .map((item) => {
      const name = item.elementLabel || '未命名元素'
      return `| ${escapeCell(name)} | ${escapeCell(
        item.supports?.value
      )} | ${escapeCell(item.trigger?.value)} | ${escapeCell(
        item.precondition?.value
      )} | ${escapeCell(item.feedback?.value)} | ${escapeCell(
        item.exception?.value
      )} |`
    })
    .filter((row) => {
      if (seen.has(row)) return false
      seen.add(row)
      return true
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
