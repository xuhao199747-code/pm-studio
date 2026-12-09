export interface FlowNode {
  id: string
  name: string
  type: string
  anchors?: string[]
  primaryAnchor?: string
  entry?: boolean
  subflow?: string
  position?: { x: number; y: number }
}

export interface FlowEdge {
  from: string
  to: string
  label?: string
  sourceHandle?: string
  targetHandle?: string
}

export interface Flow {
  nodes: FlowNode[]
  edges: FlowEdge[]
}

export interface FlowDoc extends Flow {
  id: string
  title: string
  feature?: string
}

export interface FlowFile {
  flows: FlowDoc[]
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

export interface LinkDemo {
  route?: string
  state?: string
}

export interface CatalogPrd {
  id: string
  title: string
  feature: string
  demo?: LinkDemo | null
  pinned?: boolean
  flowId?: string
  flow?: string[]
  anchors?: string[]
  functions?: CatalogFunction[]
}

export interface CatalogFunction {
  id: string
  title: string
  section?: string
  flowId?: string
  flow?: string[]
  anchors?: string[]
  fields?: string[]
}

export interface CatalogCategory {
  id: string
  title: string
  pinned?: boolean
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

export async function trashPath(rel: string): Promise<void> {
  await ensureOk(
    await fetch('/__pm/trash', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ path: rel })
    })
  )
}

export function parseFlows(legacyRaw: string, flowsRaw: string): FlowDoc[] {
  try {
    const data = JSON.parse(flowsRaw) as FlowFile
    if (Array.isArray(data.flows) && data.flows.length > 0) {
      return data.flows
        .filter(
          (item) =>
            !!item &&
            typeof item.id === 'string' &&
            Array.isArray(item.nodes)
        )
        .map((item) => ({
          id: item.id,
          title: item.title || item.id,
          feature: item.feature,
          nodes: item.nodes,
          edges: Array.isArray(item.edges) ? item.edges : []
        }))
    }
  } catch {
    /* fall through to legacy */
  }
  try {
    const legacy = JSON.parse(legacyRaw) as Partial<Flow>
    if (Array.isArray(legacy.nodes) && legacy.nodes.length > 0) {
      return [
        {
          id: 'main',
          title: '主流程',
          nodes: legacy.nodes,
          edges: Array.isArray(legacy.edges) ? legacy.edges : []
        }
      ]
    }
  } catch {
    /* ignore */
  }
  return []
}

export function functionFlowId(
  fn: CatalogFunction,
  flows: FlowDoc[]
): string {
  if (fn.flowId && flows.some((flow) => flow.id === fn.flowId)) {
    return fn.flowId
  }
  if (fn.flow?.length) {
    const hit = flows.find((flow) => {
      const ids = new Set(flow.nodes.map((node) => node.id))
      return fn.flow?.every((id) => ids.has(id))
    })
    if (hit) return hit.id
  }
  return flows[0]?.id || ''
}

export function fieldsForFunction(
  fn: CatalogFunction | undefined,
  fields: FieldDef[],
  sectionText = ''
): FieldDef[] {
  if (!fn) return []
  if (Array.isArray(fn.fields)) {
    const wanted = new Set(fn.fields)
    return fields.filter((field) => wanted.has(field.name))
  }
  const text = `${fn.title} ${fn.section || ''}`.replace(/\s+/g, '')
  let best = ''
  for (const field of fields) {
    const module = (field.module || '').replace(/\s+/g, '')
    if (!module || module.length <= best.length) continue
    if (text.includes(module)) best = module
  }
  if (best) {
    return fields.filter(
      (field) => (field.module || '').replace(/\s+/g, '') === best
    )
  }
  if (sectionText) {
    const hits = fields.filter((field) => sectionText.includes(field.name))
    if (hits.length) return hits
  }
  return []
}

export function sortCatalog(
  categories: CatalogCategory[]
): CatalogCategory[] {
  const byPinned = <T extends { pinned?: boolean }>(a: T, b: T) =>
    Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))
  return [...categories]
    .sort(byPinned)
    .map((category) => ({
      ...category,
      prds: [...category.prds].sort(byPinned)
    }))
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
      return sortCatalog(
        data.categories.filter(
          (category) =>
            !!category &&
            typeof category.id === 'string' &&
            Array.isArray(category.prds)
        )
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
