import JSZip from 'jszip'
import type { FieldDef, FlowDoc } from './pm'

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

function mermaidLabel(value: string) {
  return value.replace(/"/g, '&quot;').replace(/\n+/g, ' ')
}

export function flowToMermaid(flow: FlowDoc) {
  const lines = ['flowchart TD']
  for (const node of flow.nodes) {
    lines.push(`  ${node.id}["${mermaidLabel(node.name)}"]`)
  }
  for (const edge of flow.edges) {
    const label = edge.label
      ? `|${String(edge.label).replace(/\|/g, '/')}|`
      : ''
    lines.push(`  ${edge.from} -->${label} ${edge.to}`)
  }
  return lines.join('\n')
}

function stripLeadingH1(markdown: string) {
  return markdown.replace(/^\s*#\s+[^\n]*\n?/, '').replace(/^\s+/, '')
}

const TYPE_LABELS: Record<string, string> = {
  page: '页面',
  action: '操作',
  rule: '规则',
  system: '系统',
  feedback: '反馈',
  decision: '判断'
}

function stepsSection(flow: FlowDoc) {
  if (flow.nodes.length === 0) return '_还没有步骤_'
  return flow.nodes
    .map((node, index) => {
      const anchors = node.anchors?.length
        ? ` · 页面元素：${node.anchors.join('、')}`
        : ''
      const type = TYPE_LABELS[node.type] || node.type
      return `${index + 1}. ${node.name}（${type}）${anchors}`
    })
    .join('\n')
}

function edgesSection(flow: FlowDoc) {
  if (flow.edges.length === 0) return '_还没有流转关系_'
  const names = new Map(flow.nodes.map((node) => [node.id, node.name]))
  const head =
    '| 从 | 到 | 条件 / 说明 |\n' + '| --- | --- | --- |'
  const rows = flow.edges.map((edge) => {
    const from = names.get(edge.from) || edge.from
    const to = names.get(edge.to) || edge.to
    return `| ${cell(from)} | ${cell(to)} | ${cell(edge.label) || '-'} |`
  })
  return [head, ...rows].join('\n')
}

function flowDetail(flow: FlowDoc, headingLevel = 2) {
  const heading = '#'.repeat(headingLevel)
  return `\`\`\`mermaid
${flowToMermaid(flow)}
\`\`\`

${heading} 步骤

${stepsSection(flow)}

${heading} 流转关系

${edgesSection(flow)}`
}

export function buildFlowMarkdown(flow: FlowDoc) {
  return `# ${flow.id} · ${flow.title}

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
      (flow) => `## ${flow.id} · ${flow.title}

${flowDetail(flow, 3)}`
    )
    .join('\n\n')
  return `# ${input.title} · 全部流程

> 共 ${input.flows.length} 条流程，按工作台顺序导出；流程图使用 Mermaid。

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
}) {
  const { title, prd, flows, fields, changes } = input
  const flowSections = flows
    .map(
      (flow) => `### ${flow.id} · ${flow.title}

${flowDetail(flow, 4)}`
    )
    .join('\n\n')

  return `# ${title}

> 由 PRD 工作台导出 · ${new Date().toLocaleString('zh-CN')}

## 一、PRD 正文

${stripLeadingH1(prd) || '_还没有正文_'}

## 附录 A · 功能流程

${flowSections || '_还没有流程_'}

## 附录 B · 字段字典

${fieldsTable(fields)}

## 附录 C · 变更记录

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
        `${flow.id}-${safeName(flow.title)}.md`,
        buildFlowMarkdown(flow)
      )
    }
  }

  root.file(
    'README.md',
    `# ${input.title} 交付包

- \`PRD.md\`：PRD 正文
- \`全部内容.md\`：PRD + 所有流程图 + 字段 + 变更，一个文件全包含
- \`flows/\`：每条流程单独一个 Markdown，流程图是 Mermaid
- \`flows.json\`：流程结构化数据
- \`fields.json\`：字段字典结构化数据
- \`changes.md\`：本次变更

导出的流程图使用 Mermaid，可在支持 Mermaid 的 Markdown 工具里直接查看，
也可以把 \`\`\`mermaid 代码块粘贴到 mermaid.live 编辑。
`
  )

  return await zip.generateAsync({ type: 'blob' })
}
