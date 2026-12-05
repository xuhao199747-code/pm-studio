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
  pmId?: string
  tag: string
  label: string
  text: string
}

export interface LinkDemo {
  route?: string
  state?: string
}

export interface CatalogPrd {
  id: string
  title: string
  feature: string
  demo?: LinkDemo | null
  flow?: string[]
  anchors?: string[]
  functions?: CatalogFunction[]
}

export interface CatalogFunction {
  id: string
  title: string
  section?: string
  flow?: string[]
  anchors?: string[]
}

export interface CatalogCategory {
  id: string
  title: string
  prds: CatalogPrd[]
}

export interface CatalogFile {
  categories: CatalogCategory[]
}

export interface SectionSlice {
  title: string
  content: string
  line: number
  end: number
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

export function chapterBySection(
  chapters: Chapter[],
  section?: string
): Chapter | null {
  const value = (section || '').trim()
  if (!value) return null
  return (
    chapters.find(
      (chapter) =>
        chapter.title === value ||
        chapter.title.startsWith(`${value} `) ||
        chapter.title.startsWith(`${value}　`)
    ) || null
  )
}

export function parseCatalog(raw: string): CatalogCategory[] {
  try {
    const data = JSON.parse(raw) as CatalogFile
    if (Array.isArray(data.categories)) {
      return data.categories.filter(
        (category) =>
          !!category &&
          typeof category.id === 'string' &&
          Array.isArray(category.prds)
      )
    }
  } catch {
    /* fall through */
  }
  return []
}

export function findSection(
  full: string,
  query?: string
): SectionSlice | null {
  const value = (query || '').trim()
  if (!value) return null
  const lines = full.split('\n')
  const index = lines.findIndex(
    (line) => /^#{1,6}\s+/.test(line) && line.includes(value)
  )
  if (index < 0) return null
  const level = (lines[index].match(/^#+/) || [''])[0].length
  let end = lines.length
  for (let i = index + 1; i < lines.length; i++) {
    const heading = lines[i].match(/^(#{1,6})\s+/)
    if (heading && heading[1].length <= level) {
      end = i
      break
    }
  }
  return {
    title: lines[index].replace(/^#+\s*/, '').trim(),
    content: lines.slice(index, end).join('\n').replace(/\s+$/, ''),
    line: index,
    end
  }
}

export function replaceSection(
  full: string,
  section: SectionSlice,
  newContent: string
): string {
  const lines = full.split('\n')
  return [
    ...lines.slice(0, section.line),
    ...newContent.replace(/\s+$/, '').split('\n'),
    '',
    ...lines.slice(section.end)
  ].join('\n')
}

export function demoTarget(base: string, demo?: LinkDemo | null): string {
  if (!demo) return base
  try {
    const url = new URL(base)
    if (demo.route) url.pathname = demo.route
    if (demo.state) url.searchParams.set('s', demo.state)
    else url.searchParams.delete('s')
    url.hash = ''
    return url.toString()
  } catch {
    return base
  }
}
