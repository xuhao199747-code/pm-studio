import JSZip from 'jszip'
import type { CatalogFunction, FieldDef, FlowDoc } from './pm'

function safeName(value: string) {
  const name = value
    .trim()
    .replace(/[\\/:*?"<>|#\s]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return name || 'PRD'
}

function cell(value?: string) {
  return String(value ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\n+/g, ' ')
    .trim()
}

function mermaidText(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\|/g, '/')
    .replace(/\n+/g, ' ')
}

const TYPE_LABELS: Record<string, string> = {
  page: '页面',
  action: '操作',
  rule: '规则',
  system: '系统',
  feedback: '反馈',
  decision: '判断'
}

export function flowToMermaid(flow: FlowDoc) {
  if (flow.nodes.length === 0) return 'flowchart TB'
  const ids = new Map<string, string>()
  flow.nodes.forEach((node, index) => ids.set(node.id, `n${index + 1}`))
  const lines = ['flowchart TB']
  for (const node of flow.nodes) {
    const kind = TYPE_LABELS[node.type] || node.type
    const label = kind
      ? `${mermaidText(node.name)}<br/>${mermaidText(kind)}`
      : mermaidText(node.name)
    lines.push(`  ${ids.get(node.id)}("${label}")`)
  }
  for (const edge of flow.edges) {
    const from = ids.get(edge.from)
    const to = ids.get(edge.to)
    if (!from || !to) continue
    const label = edge.label
      ? `|${mermaidText(String(edge.label))}|`
      : ''
    lines.push(`  ${from} -->${label} ${to}`)
  }
  lines.push(
    '  classDef flowNode fill:#1e222b,stroke:#3a4150,stroke-width:1px,color:#e8eaed;'
  )
  lines.push(`  class ${Array.from(ids.values()).join(',')} flowNode;`)
  return lines.join('\n')
}

function stripLeadingH1(markdown: string) {
  return markdown.replace(/^\s*#\s+[^\n]*\n?/, '').replace(/^\s+/, '')
}

function flowBranchNotes(flow: FlowDoc) {
  const names = new Map(flow.nodes.map((node) => [node.id, node.name]))
  const order = new Map(flow.nodes.map((node, index) => [node.id, index]))
  const outgoing = new Map<string, typeof flow.edges>()
  for (const edge of flow.edges) {
    if (!names.has(edge.from) || !names.has(edge.to)) continue
    const list = outgoing.get(edge.from) || []
    list.push(edge)
    outgoing.set(edge.from, list)
  }

  const notes: string[] = []
  for (const node of flow.nodes) {
    const edges = outgoing.get(node.id) || []
    if (edges.length < 2) continue
    const choices = edges.map((edge) => {
      const target = names.get(edge.to) || '下一步'
      return edge.label
        ? `走「${edge.label}」到「${target}」`
        : `到「${target}」`
    })
    notes.push(`从「${node.name}」可以${choices.join('，或')}。`)
  }
  for (const edge of flow.edges) {
    const from = order.get(edge.from)
    const to = order.get(edge.to)
    if (from === undefined || to === undefined) continue
    if (to > from) continue
    if ((outgoing.get(edge.from) || []).length > 1) continue
    const label = edge.label ? `「${edge.label}」` : '回退'
    notes.push(
      `${label}会从「${names.get(edge.from)}」回到「${names.get(edge.to)}」。`
    )
  }
  return notes.join('\n\n')
}

function flowDetail(flow: FlowDoc) {
  if (flow.nodes.length === 0) return '还没有流程步骤。'
  const graph = ['```mermaid', flowToMermaid(flow), '```'].join('\n')
  const notes = flowBranchNotes(flow)
  return notes ? `${graph}\n\n${notes}` : graph
}

function isOverviewFlow(flow: FlowDoc) {
  const level = (flow as FlowDoc & { level?: string }).level
  return (
    level === 'L1' ||
    flow.feature === 'main' ||
    /总流程|整体流程|主流程/.test(flow.title)
  )
}

function normalizeTitle(value: string) {
  return value
    .replace(/^[0-9.、\s]+/, '')
    .replace(/[（(].*?[)）]/g, '')
    .replace(/\s+/g, '')
    .trim()
}

function flowBlock(flows: FlowDoc[], headingLevel: number) {
  const heading = `${'#'.repeat(headingLevel)} 流程`
  if (flows.length === 1) {
    return [heading, '', flowDetail(flows[0]), '']
  }
  const parts: string[] = [heading, '']
  for (const flow of flows) {
    parts.push(`**${flow.title}**`, '', flowDetail(flow), '')
  }
  return parts
}

function matchSectionFlows(
  sectionTitle: string,
  functions: CatalogFunction[] | undefined,
  flows: FlowDoc[],
  used: Set<string>
) {
  const target = normalizeTitle(sectionTitle)
  const fn = (functions || []).find((item) => {
    if (used.has(`fn:${item.id}`)) return false
    const section = normalizeTitle(item.section || '')
    return (
      (section && section === target) ||
      normalizeTitle(item.title) === target ||
      (section && target.startsWith(section))
    )
  })
  if (fn) used.add(`fn:${fn.id}`)

  const picked: FlowDoc[] = []
  if (fn) {
    for (const flow of flows) {
      if (used.has(flow.id) || isOverviewFlow(flow)) continue
      if (flow.feature === fn.id || flow.id === fn.flowId) picked.push(flow)
    }
  }
  if (picked.length === 0) {
    for (const flow of flows) {
      if (used.has(flow.id) || isOverviewFlow(flow)) continue
      if (normalizeTitle(flow.title) === target) picked.push(flow)
    }
  }
  for (const flow of picked) used.add(flow.id)
  return picked
}

function replaceFlowParagraph(
  lines: string[],
  start: number,
  end: number,
  next: string[]
) {
  return { start, end, next }
}

function insertFlowsIntoBody(
  markdown: string,
  flows: FlowDoc[],
  functions?: CatalogFunction[]
) {
  const used = new Set<string>()
  if (flows.length === 0) return { markdown, used }
  const lines = markdown.split('\n')

  const featureIndex = lines.findIndex(
    (line) =>
      /^##\s+/.test(line) &&
      line.replace(/^#+\s*/, '').trim() === '功能说明'
  )
  if (featureIndex < 0) return { markdown, used }

  let featureEnd = lines.length
  for (let i = featureIndex + 1; i < lines.length; i++) {
    if (/^#{1,2}\s+/.test(lines[i])) {
      featureEnd = i
      break
    }
  }

  const sections: Array<{ title: string; start: number; end: number; introEnd: number }> = []
  for (let i = featureIndex + 1; i < featureEnd; i++) {
    const match = lines[i].match(/^###\s+(.+)$/)
    if (!match) continue
    let end = featureEnd
    for (let j = i + 1; j < featureEnd; j++) {
      if (/^#{2,3}\s+/.test(lines[j])) {
        end = j
        break
      }
    }
    let introEnd = Math.min(end, i + 1)
    while (introEnd < end && lines[introEnd].trim() !== '') introEnd++
    sections.push({
      title: match[1].trim(),
      start: i,
      end,
      introEnd
    })
    i = end - 1
  }

  const edits: Array<{ start: number; end: number; next: string[] }> = []
  const total = flows.find(isOverviewFlow)
  if (total) {
    let start = featureIndex + 1
    while (start < featureEnd && lines[start].trim() === '') start++
    let end = start
    while (end < featureEnd && lines[end].trim() !== '') end++
    const block = [
      '### 总流程',
      '',
      flowDetail(total),
      ''
    ]
    if (start < featureEnd && /^(整体流程|总流程)[：:]/.test(lines[start])) {
      edits.push(replaceFlowParagraph(lines, start, end, block))
    } else {
      const insertAt = sections[0]?.start ?? featureEnd
      edits.push({ start: insertAt, end: insertAt, next: block })
    }
    used.add(total.id)
  }

  for (const section of sections) {
    const picked = matchSectionFlows(section.title, functions, flows, used)
    if (picked.length === 0) continue
    const block = flowBlock(picked, 4)
    let paragraphStart = -1
    for (let i = section.start + 1; i < section.end; i++) {
      if (/^(流程|业务流程|功能流程)[：:]/.test(lines[i].trim())) {
        paragraphStart = i
        break
      }
    }
    if (paragraphStart >= 0) {
      let paragraphEnd = paragraphStart + 1
      while (paragraphEnd < section.end && lines[paragraphEnd].trim() !== '') {
        paragraphEnd++
      }
      edits.push(replaceFlowParagraph(lines, paragraphStart, paragraphEnd, block))
    } else {
      edits.push({ start: section.end, end: section.end, next: block })
    }
  }

  const output = [...lines]
  for (const edit of edits.sort((a, b) => b.start - a.start || b.end - a.end)) {
    output.splice(edit.start, edit.end - edit.start, ...edit.next)
  }
  return { markdown: output.join('\n'), used }
}

export function buildFlowMarkdown(flow: FlowDoc) {
  return `# ${flow.title}

${flowDetail(flow)}
`
}

export function buildAllFlowsMarkdown(input: {
  title: string
  flows: FlowDoc[]
}) {
  if (input.flows.length === 0) {
    return `# ${input.title} · 全部流程

_还没有流程。_
`
  }
  const body = input.flows
    .map(
      (flow) => `## ${flow.title}

${flowDetail(flow)}`
    )
    .join('\n\n')
  return `# ${input.title} · 全部流程

> 共 ${input.flows.length} 条流程；每条先给流程图，有分支时再补一句走向说明。

${body}
`
}

function fieldsTable(fields: FieldDef[]) {
  if (fields.length === 0) return '_还没有字段_'
  const head =
    '| 字段 | 类型 | 必填 | 枚举 | 默认值 | 校验 | 模块 |\n' +
    '| --- | --- | --- | --- | --- | --- | --- |'
  const rows = fields.map(
    (field) =>
      `| ${cell(field.name)} | ${cell(field.type)} | ${cell(
        field.required
      )} | ${cell(field.enum)} | ${cell(field.default)} | ${cell(
        field.validation
      )} | ${cell(field.module)} |`
  )
  return [head, ...rows].join('\n')
}

export function buildBundleMarkdown(input: {
  title: string
  prd: string
  flows: FlowDoc[]
  fields: FieldDef[]
  changes: string
  functions?: CatalogFunction[]
}) {
  const { title, prd, flows, fields, changes, functions } = input
  const inserted = insertFlowsIntoBody(stripLeadingH1(prd), flows, functions)
  const leftover = flows.filter((flow) => !inserted.used.has(flow.id))
  const leftoverSection =
    leftover.length > 0
      ? `
## 附录：其他流程

${leftover
  .map(
    (flow) => `### ${flow.title}

${flowDetail(flow)}`
  )
  .join('\n\n')}
`
      : ''

  return `# ${title}

> 由 PRD 工作台导出 · ${new Date().toLocaleString('zh-CN')}

## PRD 正文

${inserted.markdown || '_还没有正文_'}
${leftoverSection}

## 附录：字段说明

${fieldsTable(fields)}

## 附录：变更记录

${changes.trim() || '_还没有变更记录_'}
`
}

export function downloadText(
  filename: string,
  content: string,
  mime = 'text/markdown;charset=utf-8'
) {
  const blob = new Blob([content], { type: mime })
  downloadBlob(filename, blob)
}

export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 4000)
}

export async function buildBundleZip(input: {
  title: string
  prd: string
  flows: FlowDoc[]
  fields: FieldDef[]
  changes: string
}) {
  const folder = safeName(input.title)
  const zip = new JSZip()
  const root = zip.folder(folder)
  if (!root) throw new Error('创建压缩包失败')

  root.file('PRD.md', input.prd)
  root.file(
    '全部内容.md',
    buildBundleMarkdown({
      title: input.title,
      prd: input.prd,
      flows: input.flows,
      fields: input.fields,
      changes: input.changes
    })
  )
  root.file('flows.json', JSON.stringify({ flows: input.flows }, null, 2))
  root.file('fields.json', JSON.stringify(input.fields, null, 2))
  root.file('changes.md', input.changes || '')

  const flowFolder = root.folder('flows')
  if (flowFolder) {
    for (const flow of input.flows) {
      flowFolder.file(
        `${safeName(flow.title)}.md`,
        buildFlowMarkdown(flow)
      )
    }
  }

  root.file(
    'README.md',
    `# ${input.title} 交付包

- \`PRD.md\`：PRD 正文
- \`全部内容.md\`：PRD + 所有流程 + 字段 + 变更，一个文件全包含
- \`flows/\`：每条流程单独一个 Markdown，里面是和画布同构的流程图
- \`flows.json\`：流程结构化数据
- \`fields.json\`：字段字典结构化数据
- \`changes.md\`：本次变更

PRD 正文和导出的流程都不出现节点 ID；流程图按入口到结果的顺序自上而下排布，
有分支的步骤会在图后用一句话说明走向。
`
  )

  return await zip.generateAsync({ type: 'blob' })
}
