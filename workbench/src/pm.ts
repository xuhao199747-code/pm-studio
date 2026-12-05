export type AnchorKind = 'data-pm-id' | 'id' | 'path'

export interface Anchor {
  kind: AnchorKind
  value: string
}

export interface Annotation {
  id: string
  anchor: Anchor
  elementLabel: string
  step: string
  trigger: string
  precondition: string
  feedback: string
  jump: string
  exception: string
  note?: string
  updatedAt: string
}

export interface FlowNode {
  id: string
  name: string
  type: string
}

export interface FlowEdge {
  from: string
  to: string
  label?: string
}

export interface Flow {
  nodes: FlowNode[]
  edges: FlowEdge[]
}

export interface FieldDef {
  name: string
  type: string
  required: string
  enum?: string
  default?: string
  validation?: string
  module?: string
}

export interface Chapter {
  id: string
  title: string
  category: string
  level: number
  headingLine: number
  contentStart: number
  contentEnd: number
  content: string
}

export interface SelectedElement {
  anchor: Anchor
  tag: string
  label: string
  text: string
}

export function sameAnchor(a: Anchor, b: Anchor): boolean {
  return !!a && !!b && a.kind === b.kind && a.value === b.value
}

async function ensureOk(res: Response): Promise<Response> {
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`)
  return res
}

export async function listFeatures(): Promise<string[]> {
  const res = await ensureOk(await fetch('/__pm/features'))
  return (await res.json()) as string[]
}

export async function readText(rel: string): Promise<string> {
  const res = await ensureOk(
    await fetch('/__pm/file?path=' + encodeURIComponent(rel))
  )
  return await res.text()
}

export async function saveText(rel: string, content: string): Promise<void> {
  await ensureOk(
    await fetch('/__pm/save', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ path: rel, content })
    })
  )
}

export function parseChapters(full: string): Chapter[] {
  const lines = full.split('\n')
  const hasSub = lines.some((line) => /^###\s+/.test(line))
  const chapterLevel = hasSub ? 3 : 2
  const chapterRe = chapterLevel === 3 ? /^###\s+(.*)$/ : /^##\s+(.*)$/
  let category = ''
  const chapters: Chapter[] = []

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (hasSub && /^##\s+/.test(line)) {
      category = line.replace(/^##\s+/, '').trim()
      continue
    }
    if (!hasSub) category = ''

    const match = line.match(chapterRe)
    if (!match) continue

    const title = match[1].trim()
    let end = lines.length
    for (let j = i + 1; j < lines.length; j++) {
      const heading = lines[j].match(/^(#{2,3})\s+/)
      if (heading && heading[1].length <= chapterLevel) {
        end = j
        break
      }
    }
    const content = lines
      .slice(i + 1, end)
      .join('\n')
      .replace(/\s+$/, '')
    chapters.push({
      id: `${category}::${title}`,
      title,
      category,
      level: chapterLevel,
      headingLine: i,
      contentStart: i + 1,
      contentEnd: end,
      content
    })
    i = end - 1
  }
  return chapters
}

export function replaceChapter(
  full: string,
  chapter: Chapter,
  newContent: string
): string {
  const lines = full.split('\n')
  return [
    ...lines.slice(0, chapter.contentStart),
    ...newContent.split('\n'),
    ...lines.slice(chapter.contentEnd)
  ].join('\n')
}
