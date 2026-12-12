import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import CapabilityPanel from './CapabilityPanel'
import FlowEditor from './FlowEditor'
import FlowOverview from './FlowOverview'
import {
  buildBundleMarkdown,
  downloadText
} from './export'
import {
  buildCapabilities,
  capabilityPayload,
  parseAnnotations,
  patchCapability,
  stripCapabilityBlocks,
  withAllCapabilityBlocks,
  type CapabilityAnnotation,
  type CapabilityFieldKey
} from './capabilities'
import {
  type CatalogCategory,
  type CatalogPrd,
  type FieldDef,
  type FlowDoc,
  type FlowNode,
  demoTarget,
  fieldsForFunction,
  findSection,
  functionFlowId,
  parseCatalog,
  parseFlows,
  readText,
  replaceSection,
  saveText,
  sortCatalog,
  trashPath
} from './pm'

type RightTab = 'prd' | 'flow' | 'fields' | 'capabilities' | 'changes'
type WorkMode = 'edit' | 'review'

const FLOW_GROUP_LABELS: Record<string, string> = {
  main: '主流程',
  list: '列表页',
  create: '新建',
  detail: '详情',
  other: '其他'
}

function flowGroupLabel(key: string): string {
  return FLOW_GROUP_LABELS[key] || key
}

function flowIdForPrd(prd: CatalogPrd, flows: FlowDoc[]): string {
  if (prd.flowId && flows.some((flow) => flow.id === prd.flowId)) {
    return prd.flowId
  }
  if (prd.flow?.length) {
    const hit = flows.find((flow) => {
      const ids = new Set(flow.nodes.map((node) => node.id))
      return prd.flow?.every((id) => ids.has(id))
    })
    if (hit) return hit.id
  }
  return ''
}

const DEFAULT_FEATURE = 'current'
const DESIGN_WIDTH = 1440
const PARAMS = new URLSearchParams(window.location.search)
const URL_TARGET = PARAMS.get('target')
const EMBED = PARAMS.get('embed') === '1'
const DEV = Boolean((import.meta as any).env?.DEV)

if (!EMBED) window.location.replace('/')

interface Rect {
  left: number
  top: number
  width: number
  height: number
}

interface Selection {
  categoryId: string
  prdId: string
  functionId?: string
}

interface RowMenu {
  kind: 'category' | 'prd'
  categoryId: string
  prdId?: string
}

type DialogState =
  | {
      type: 'new-category' | 'rename-category'
      categoryId?: string
      value: string
    }
  | {
      type: 'new-prd' | 'rename-prd'
      categoryId: string
      prdId?: string
      value: string
    }
  | { type: 'delete-category'; categoryId: string }
  | { type: 'delete-prd'; categoryId: string; prdId: string }

function featurePath(feature: string, file: string) {
  return `.pm/features/${feature}/${file}`
}

function newId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}`
}

function featureIdFromTitle(title: string) {
  const now = new Date()
  const date = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0')
  ].join('-')
  const slug =
    title
      .trim()
      .replace(/[\\/:*?"<>|#\s]+/g, '-')
      .slice(0, 16) || 'prd'
  return `F-${date}-${slug}-${Date.now().toString(36).slice(-4)}`
}

function newPrdDoc(title: string, feature: string) {
  return `# ${title} PRD

## 文档信息

| 项 | 内容 |
| --- | --- |
| 功能名称 | ${title} |
| 所属模块 | 待补充 |
| 变更类型 | 新增 |
| 状态 | 草案 |
| 一句话描述 | 待补充 |

## 背景与范围

待补充：现在是什么样、哪里有问题、为什么现在做。

本次做到：

- 待补充。

本次不做：

- 待补充。

现状与参考：

- 现有入口：待确认
- 可复用：待确认
- 约束：待确认
- 待确认：待确认

## 功能清单

| 模块 | 功能 | 说明 |
| --- | --- | --- |
| 待补充 | 待补充 | 待补充 |

待补充：功能之间的关系，用功能名称写。

## 功能说明

整体流程：待补充，四到六步。

### 待补充

待补充：这个功能是什么、给谁用、解决什么问题。

流程：待补充。

前置条件：

- 待补充。

核心规则：

- 待补充。

状态与结果：

- 待补充。

异常与边界：

- 待补充。

页面与交互：

- 页面目标：待补充。
- 入口：待补充。
- 主要信息与操作：待补充。
- 状态与反馈：待补充。
- 空态与异常：待补充。

## 数据、权限与约束

数据对象：

| 数据对象 | 保存什么 |
| --- | --- |
| 待补充 | 待补充 |

关键字段：

| 字段 | 类型 | 必填 | 枚举 | 校验 |
| --- | --- | --- | --- | --- |
| 待补充 | 待补充 | 待补充 | — | 待补充 |

- 权限边界：待补充。
- 兼容与影响：待补充。
- 非功能要求：待补充。

## 验收

| 场景 | 前置条件 | 操作 | 预期结果 |
| --- | --- | --- | --- |
| 待补充 | 待补充 | 待补充 | 待补充 |

## 待确认

- 待补充。
`
}

function iframeSrc(target: string): string {
  try {
    const url = new URL(target)
    const path = url.pathname || '/'
    const search = url.search || ''
    const hash = url.hash || ''
    const joiner = search ? '&' : '?'
    return `${path}${search}${joiner}__pm_target=${encodeURIComponent(
      target
    )}${hash}`
  } catch {
    return `/?__pm_target=${encodeURIComponent(target)}`
  }
}

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function readHashSelection(): Selection | null {
  const raw = decodeURIComponent(window.location.hash.replace(/^#/, ''))
  const [categoryId, prdId, functionId] = raw.split('/')
  if (!categoryId || !prdId) return null
  return { categoryId, prdId, functionId: functionId || undefined }
}

function writeHashSelection(selection: Selection | null) {
  const url = new URL(window.location.href)
  url.hash = selection
    ? `${encodeURIComponent(selection.categoryId)}/${encodeURIComponent(
        selection.prdId
      )}${selection.functionId ? `/${encodeURIComponent(selection.functionId)}` : ''}`
    : ''
  window.history.replaceState(null, '', url.toString())
}

export default function App() {
  const [initialFeature] = useState<string>(() => {
    const fromUrl = PARAMS.get('feature')
    return fromUrl || localStorage.getItem('pm.feature') || DEFAULT_FEATURE
  })
  const [catalog, setCatalog] = useState<CatalogCategory[]>([])
  const [featureName, setFeatureName] = useState('')
  const [featureDescription, setFeatureDescription] = useState('')
  const [configFeature, setConfigFeature] = useState('')

  const [fullPrd, setFullPrd] = useState('')
  const [flows, setFlows] = useState<FlowDoc[]>([])
  const [activeFlowId, setActiveFlowId] = useState('')
  const [flowView, setFlowView] = useState<'flow' | 'all'>('all')
  const [pathIds, setPathIds] = useState<string[] | null>(null)
  const [focusedNodeId, setFocusedNodeId] = useState('')
  const [fields, setFields] = useState<FieldDef[]>([])
  const [annotations, setAnnotations] = useState<CapabilityAnnotation[]>([])
  const [changes, setChanges] = useState('')
  const [selection, setSelection] = useState<Selection | null>(null)
  const [rightTab, setRightTab] = useState<RightTab>('prd')
  const [prdEditing, setPrdEditing] = useState(false)
  const [changesEditing, setChangesEditing] = useState(false)
  const [rowMenu, setRowMenu] = useState<RowMenu | null>(null)
  const [dialog, setDialog] = useState<DialogState | null>(null)
  const [focusStep, setFocusStep] = useState<{
    anchor: string
    stepId: string
  } | null>(null)
  const [picking, setPicking] = useState(false)
  const [status, setStatus] = useState('')
  const [scale, setScale] = useState(1)
  const [logicalHeight, setLogicalHeight] = useState(900)
  const [zoomMode, setZoomMode] = useState<'fit' | '100'>('fit')
  const [mode, setMode] = useState<WorkMode>(DEV ? 'edit' : 'review')
  const [editable, setEditable] = useState(DEV)

  useEffect(() => {
    if (mode !== 'review') return
    setPicking(false)
  }, [mode])

  useEffect(() => {
    let alive = true
    fetch('/__pm/capabilities', { cache: 'no-store' })
      .then((res) => {
        const type = res.headers.get('content-type') || ''
        if (!res.ok || !type.includes('application/json')) return null
        return res.json()
      })
      .then((data) => {
        if (alive) setEditable(Boolean(data && data.writable))
      })
      .catch(() => {
        if (alive) setEditable(false)
      })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!editable) setMode('review')
  }, [editable])
  const [baseTarget, setBaseTarget] = useState(
    URL_TARGET || 'http://127.0.0.1:5173'
  )
  const [heldSource, setHeldSource] = useState('')

  const iframeRef = useRef<HTMLIFrameElement>(null)
  const canvasRef = useRef<HTMLDivElement>(null)
  const prdTimer = useRef<number | undefined>(undefined)
  const changesTimer = useRef<number | undefined>(undefined)
  const flowTimer = useRef<number | undefined>(undefined)
  const capabilityTimer = useRef<number | undefined>(undefined)
  const statusTimer = useRef<number | undefined>(undefined)
  const focusNext = useRef(false)
  const pickingRef = useRef(false)

  const selectedCategory = useMemo(
    () =>
      catalog.find((category) => category.id === selection?.categoryId) || null,
    [catalog, selection]
  )
  const selectedPrd = useMemo(
    () =>
      selectedCategory?.prds.find((prd) => prd.id === selection?.prdId) ||
      null,
    [selectedCategory, selection]
  )
  const feature = selectedPrd?.feature || initialFeature
  const activeFunction =
    selectedPrd?.functions?.find(
      (item) => item.id === selection?.functionId
    ) || null
  const activeSection = useMemo(
    () => (activeFunction ? findSection(fullPrd, activeFunction.section) : null),
    [activeFunction, fullPrd]
  )
  const activeFlow = useMemo(
    () =>
      flows.find((item) => item.id === activeFlowId) ||
      flows[0] || { id: '', title: '未命名流程', nodes: [], edges: [] },
    [activeFlowId, flows]
  )
  const flowGroups = useMemo(() => {
    const order: string[] = []
    const grouped = new Map<string, FlowDoc[]>()
    for (const item of flows) {
      const key = item.feature || 'other'
      const bucket = grouped.get(key)
      if (bucket) {
        bucket.push(item)
      } else {
        grouped.set(key, [item])
        order.push(key)
      }
    }
    if (order.indexOf('main') > 0) {
      order.splice(order.indexOf('main'), 1)
      order.unshift('main')
    }
    return order.map((key) => ({
      key,
      label: flowGroupLabel(key),
      flows: grouped.get(key) || []
    }))
  }, [flows])
  const flow = activeFlow
  const fieldFunction = useMemo(() => {
    if (activeFunction) return activeFunction
    if (!selectedPrd?.functions?.length) return null
    const overview =
      activeFlow.feature === 'main' ||
      /总流程|整体流程|主流程/.test(activeFlow.title) ||
      activeFlow.id === 'FLOW-000'
    if (overview) return null
    return (
      selectedPrd.functions.find(
        (fn) =>
          fn.id === selection?.functionId ||
          fn.flowId === activeFlow.id ||
          (fn.flow?.length &&
            fn.flow.some((id) =>
              activeFlow.nodes.some((node) => node.id === id)
            ))
      ) || null
    )
  }, [activeFlow.id, activeFlow.nodes, activeFunction, selectedPrd, selection?.functionId])
  const visibleFields = useMemo(() => {
    if (!fieldFunction) return []
    const sectionText = fieldFunction.section
      ? findSection(fullPrd, fieldFunction.section)?.content || ''
      : ''
    return fieldsForFunction(fieldFunction, fields, sectionText)
  }, [fieldFunction, fields, fullPrd])
  const linkedFlowIds = activeFunction?.flow?.length
    ? activeFunction.flow
    : activeFunction
      ? []
      : selectedPrd?.flow || []
  const flowHighlightIds = useMemo(() => {
    if (
      activeFunction &&
      functionFlowId(activeFunction, flows) !== activeFlow.id
    ) {
      return []
    }
    if (pathIds) return pathIds
    if (focusStep?.stepId) return activeFlow.nodes.map((node) => node.id)
    return linkedFlowIds
  }, [
    activeFlow.id,
    activeFlow.nodes,
    activeFunction,
    flows,
    focusStep?.stepId,
    linkedFlowIds,
    pathIds
  ])
  const demoSource = useMemo(
    () =>
      selectedPrd?.demo
        ? demoTarget(baseTarget, selectedPrd.demo)
        : heldSource || baseTarget,
    [baseTarget, heldSource, selectedPrd]
  )

  const nodeLinks = useMemo(() => {
    const map = new Map<
      string,
      { categoryId: string; prd: CatalogPrd; functionId?: string }
    >()
    for (const category of catalog) {
      for (const prd of category.prds) {
        const prdFlowId = flowIdForPrd(prd, flows)
        for (const nodeId of prd.flow || []) {
          if (!prdFlowId) continue
          map.set(`${prdFlowId}::${nodeId}`, {
            categoryId: category.id,
            prd
          })
        }
        for (const fn of prd.functions || []) {
          const flowId = functionFlowId(fn, flows)
          if (!flowId) continue
          for (const nodeId of fn.flow || []) {
            map.set(`${flowId}::${nodeId}`, {
              categoryId: category.id,
              prd,
              functionId: fn.id
            })
          }
        }
      }
    }
    return map
  }, [catalog, flows])

  const anchorLinks = useMemo(() => {
    const map = new Map<
      string,
      { categoryId: string; prd: CatalogPrd; functionId?: string }
    >()
    for (const category of catalog) {
      for (const prd of category.prds) {
        for (const fn of prd.functions || []) {
          for (const anchor of fn.anchors || []) {
            if (!map.has(anchor)) {
              map.set(anchor, {
                categoryId: category.id,
                prd,
                functionId: fn.id
              })
            }
          }
        }
        for (const anchor of prd.anchors || []) {
          if (!map.has(anchor)) {
            map.set(anchor, { categoryId: category.id, prd })
          }
        }
      }
    }
    return map
  }, [catalog])

  const prdAnchorMap = useMemo(() => {
    const map: Record<string, string> = {}
    for (const flow of flows) {
      const targets = new Set(flow.edges.map((edge) => edge.to))
      let entries = flow.nodes.filter(
        (node) => node.entry ?? !targets.has(node.id)
      )
      if (!entries.length) entries = flow.nodes.slice(0, 1)
      for (const node of entries) {
        const anchors =
          node.entry && node.anchors?.length
            ? node.anchors
            : [node.primaryAnchor || node.anchors?.[0]].filter(
                (anchor): anchor is string => !!anchor
              )
        for (const anchor of anchors) {
          if (!map[anchor]) {
            map[anchor] = `${flow.title} · ${node.name}`
          }
        }
      }
    }
    return map
  }, [flows])

  const prdAnchorIds = useMemo(
    () => Object.keys(prdAnchorMap),
    [prdAnchorMap]
  )

  const capabilities = useMemo(
    () =>
      buildCapabilities({
        prd: selectedPrd,
        flows,
        fields,
        prdText: fullPrd,
        saved: annotations
      }),
    [annotations, fields, flows, fullPrd, selectedPrd]
  )

  const cards = useMemo(() => capabilityPayload(capabilities), [capabilities])

  const flash = useCallback((message: string) => {
    setStatus(message)
    window.clearTimeout(statusTimer.current)
    statusTimer.current = window.setTimeout(() => setStatus(''), 2000)
  }, [])

  useEffect(() => {
    const onDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null
      if (!target?.closest('.row-menu')) setRowMenu(null)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [])

  const persistCatalog = useCallback(
    async (next: CatalogCategory[], message: string) => {
      const sorted = sortCatalog(next)
      setCatalog(sorted)
      try {
        await saveText(
          '.pm/catalog.json',
          JSON.stringify({ categories: sorted }, null, 2)
        )
        flash(message)
      } catch (err) {
        flash('保存目录失败：' + (err as Error).message)
      }
    },
    [flash]
  )

  const togglePinned = useCallback(
    (kind: 'category' | 'prd', categoryId: string, prdId?: string) => {
      const next = catalog.map((category) => {
        if (category.id !== categoryId) return category
        if (kind === 'category') {
          return { ...category, pinned: !category.pinned }
        }
        return {
          ...category,
          prds: category.prds.map((prd) =>
            prd.id === prdId ? { ...prd, pinned: !prd.pinned } : prd
          )
        }
      })
      void persistCatalog(
        next,
        kind === 'category'
          ? '文件夹已更新置顶'
          : 'PRD 已更新置顶'
      )
      setRowMenu(null)
    },
    [catalog, persistCatalog]
  )

  const createPrd = useCallback(
    async (categoryId: string, title: string) => {
      const feature = featureIdFromTitle(title)
      const base = `.pm/features/${feature}`
      try {
        await Promise.all([
          saveText(
            `${base}/feature.json`,
            JSON.stringify(
              { id: feature, name: title, description: '' },
              null,
              2
            )
          ),
          saveText(`${base}/prd.md`, newPrdDoc(title, feature)),
          saveText(
            `${base}/flow.json`,
            JSON.stringify({ nodes: [], edges: [] }, null, 2)
          ),
          saveText(
            `${base}/flows.json`,
            JSON.stringify({ flows: [] }, null, 2)
          ),
          saveText(`${base}/fields.json`, '[]'),
          saveText(
            `${base}/changes.md`,
            `# 变更清单\n\n## 首版\n\n- 新建 PRD：${title}\n`
          )
        ])
        const prd: CatalogPrd = {
          id: newId('prd'),
          title,
          feature,
          demo: null,
          functions: []
        }
        const next = catalog.map((category) =>
          category.id === categoryId
            ? { ...category, prds: [prd, ...category.prds] }
            : category
        )
        await persistCatalog(next, 'PRD 已创建')
        setSelection({ categoryId, prdId: prd.id })
        writeHashSelection({ categoryId, prdId: prd.id })
      } catch (err) {
        flash('创建 PRD 失败：' + (err as Error).message)
      }
    },
    [catalog, flash, persistCatalog]
  )

  const deleteEntry = useCallback(
    async (kind: 'category' | 'prd', categoryId: string, prdId?: string) => {
      const category = catalog.find((item) => item.id === categoryId)
      if (!category) return
      const removedPrds: CatalogPrd[] =
        kind === 'category'
          ? category.prds
          : category.prds.filter((prd) => prd.id === prdId)
      const next =
        kind === 'category'
          ? catalog.filter((item) => item.id !== categoryId)
          : catalog.map((item) =>
              item.id === categoryId
                ? {
                    ...item,
                    prds: item.prds.filter((prd) => prd.id !== prdId)
                  }
                : item
            )
      await persistCatalog(next, kind === 'category' ? '文件夹已删除' : 'PRD 已删除')
      for (const prd of removedPrds) {
        await trashPath(`.pm/features/${prd.feature}`).catch(() => undefined)
      }
      if (
        selection &&
        (kind === 'category'
          ? selection.categoryId === categoryId
          : selection.categoryId === categoryId && selection.prdId === prdId)
      ) {
        setSelection(null)
        writeHashSelection(null)
      }
    },
    [catalog, persistCatalog, selection]
  )

  const confirmDialog = useCallback(async () => {
    if (!dialog) return
    if (dialog.type === 'delete-category') {
      await deleteEntry('category', dialog.categoryId)
      setDialog(null)
      setRowMenu(null)
      return
    }
    if (dialog.type === 'delete-prd') {
      await deleteEntry('prd', dialog.categoryId, dialog.prdId)
      setDialog(null)
      setRowMenu(null)
      return
    }
    const title = dialog.value.trim()
    if (!title) {
      flash('名字不能为空')
      return
    }
    if (dialog.type === 'new-category') {
      const next = [
        ...catalog,
        { id: newId('folder'), title, prds: [] }
      ]
      await persistCatalog(next, '文件夹已创建')
    }
    if (dialog.type === 'rename-category') {
      const next = catalog.map((category) =>
        category.id === dialog.categoryId
          ? { ...category, title }
          : category
      )
      await persistCatalog(next, '文件夹已重命名')
    }
    if (dialog.type === 'new-prd') {
      await createPrd(dialog.categoryId, title)
    }
    if (dialog.type === 'rename-prd') {
      const next = catalog.map((category) =>
        category.id === dialog.categoryId
          ? {
              ...category,
              prds: category.prds.map((prd) =>
                prd.id === dialog.prdId ? { ...prd, title } : prd
              )
            }
          : category
      )
      await persistCatalog(next, 'PRD 已重命名')
    }
    setDialog(null)
    setRowMenu(null)
  }, [catalog, createPrd, deleteEntry, dialog, flash, persistCatalog])

  useEffect(() => {
    let alive = true
    fetch('/__pm/config', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((cfg: { target?: string; feature?: string } | null) => {
        if (!alive || !cfg) return
        if (cfg.target && !URL_TARGET) setBaseTarget(cfg.target)
        if (cfg.feature) setConfigFeature(cfg.feature)
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    readText('.pm/catalog.json')
      .then((raw) => {
        if (cancelled) return
        const parsed = parseCatalog(raw)
        const categories =
          parsed.length > 0
            ? parsed
            : [
                {
                  id: 'default',
                  title: 'PRD',
                  prds: [
                    {
                      id: initialFeature,
                      title: '当前 PRD',
                      feature: initialFeature
                    }
                  ]
                }
              ]
        setCatalog(categories)
        const fromHash = readHashSelection()
        const hashHit = fromHash
          ? categories
              .find((category) => category.id === fromHash.categoryId)
              ?.prds.find((prd) => prd.id === fromHash.prdId)
          : undefined
        const hashFunctionId =
          hashHit && fromHash?.functionId
            ? hashHit.functions?.find((fn) => fn.id === fromHash.functionId)?.id
            : undefined
        const preferredFeature =
          PARAMS.get('feature') ||
          localStorage.getItem('pm.feature') ||
          configFeature ||
          initialFeature
        const entries = categories.flatMap((category) =>
          category.prds.map((prd) => ({ category, prd }))
        )
        const preferred = entries.find(
          (entry) => entry.prd.feature === preferredFeature
        )
        const first = entries.find((entry) => !!entry.prd.demo) || entries[0]
        const initial =
          hashHit && fromHash
            ? {
                categoryId: fromHash.categoryId,
                prdId: fromHash.prdId,
                ...(hashFunctionId ? { functionId: hashFunctionId } : {})
              }
            : preferred
              ? {
                  categoryId: preferred.category.id,
                  prdId: preferred.prd.id
                }
              : first
                ? { categoryId: first.category.id, prdId: first.prd.id }
                : null
        setSelection(initial)
      })
      .catch(() => {
        if (cancelled) return
        setCatalog([
          {
            id: 'default',
            title: 'PRD',
            prds: [
              {
                id: initialFeature,
                title: '当前 PRD',
                feature: initialFeature
              }
            ]
          }
        ])
        setSelection({ categoryId: 'default', prdId: initialFeature })
      })
    return () => {
      cancelled = true
    }
  }, [initialFeature, configFeature])

  useEffect(() => {
    const featureId = selectedPrd?.feature
    if (!featureId) return
    localStorage.setItem('pm.feature', featureId)
    let cancelled = false
    setPicking(false)
    Promise.all([
      readText(featurePath(featureId, 'feature.json')).catch(() => '{}'),
      readText(featurePath(featureId, 'prd.md')).catch(() => ''),
      readText(featurePath(featureId, 'flow.json')).catch(() => ''),
      readText(featurePath(featureId, 'flows.json')).catch(() => ''),
      readText(featurePath(featureId, 'fields.json')).catch(() => ''),
      readText(featurePath(featureId, 'changes.md')).catch(() => ''),
      readText(featurePath(featureId, 'annotations.json')).catch(() => '[]')
    ]).then(([
      metaRaw,
      prd,
      flowRaw,
      flowsRaw,
      fieldsRaw,
      changesRaw,
      annotationsRaw
    ]) => {
      if (cancelled) return
      const meta = parseJson<{ name?: string; description?: string }>(
        metaRaw,
        {}
      )
      setFeatureName(meta.name || featureId)
      setFeatureDescription(meta.description || '')
      setFullPrd(prd)
      const nextFlows = parseFlows(flowRaw, flowsRaw)
      setFlows(nextFlows)
      setActiveFlowId((current) => {
        if (nextFlows.some((item) => item.id === current)) return current
        const preferred = selectedPrd?.flowId
        if (preferred && nextFlows.some((item) => item.id === preferred)) {
          return preferred
        }
        return nextFlows[0]?.id || ''
      })
      setFields(parseJson<FieldDef[]>(fieldsRaw, []))
      setAnnotations(parseAnnotations(annotationsRaw))
      setChanges(changesRaw)
    })
    return () => {
      cancelled = true
    }
  }, [selectedPrd?.feature])

  useEffect(() => {
    const el = canvasRef.current
    if (!el) return
    const recalc = () => {
      const width = el.clientWidth
      const height = el.clientHeight
      if (!width || !height) return
      const k = zoomMode === 'fit' ? width / DESIGN_WIDTH : 1
      setScale(k)
      setLogicalHeight(Math.max(600, Math.round(height / k)))
    }
    recalc()
    const observer = new ResizeObserver(recalc)
    observer.observe(el)
    return () => observer.disconnect()
  }, [zoomMode])

  const sendMode = useCallback(() => {
    const win = iframeRef.current?.contentWindow
    if (!win) return
    win.postMessage(
      { source: 'pm-workbench', type: 'pm:mode', annotate: picking },
      '*'
    )
  }, [picking])

  const postLink = useCallback((anchors: string[], focus: boolean) => {
    const win = iframeRef.current?.contentWindow
    if (!win) return
    win.postMessage(
      {
        source: 'pm-workbench',
        type: 'pm:link',
        anchors,
        focus
      },
      '*'
    )
  }, [])

  const focusedLinkNode = useMemo(
    () =>
      activeFlow.nodes.find(
        (node) => node.id === (focusStep?.stepId || focusedNodeId)
      ),
    [activeFlow.nodes, focusStep?.stepId, focusedNodeId]
  )

  const linkAnchors = useMemo(
    () =>
      focusStep?.anchor
        ? [focusStep.anchor]
        : focusedLinkNode?.anchors?.length
          ? focusedLinkNode.anchors
          : activeFunction?.anchors || [],
    [
      activeFunction?.anchors,
      focusStep?.anchor,
      focusedLinkNode
    ]
  )

  const sendLink = useCallback(
    (focus = false) => {
      postLink(linkAnchors, focus)
    },
    [linkAnchors, postLink]
  )

  const sendMap = useCallback(() => {
    const win = iframeRef.current?.contentWindow
    if (!win) return
    win.postMessage(
      {
        source: 'pm-workbench',
        type: 'pm:map',
        ids: prdAnchorIds,
        labels: prdAnchorMap,
        cards
      },
      '*'
    )
  }, [cards, prdAnchorIds, prdAnchorMap])

  const applyCapabilityChange = useCallback(
    (
      anchor: string,
      nextFields: Partial<Record<CapabilityFieldKey, string>>
    ) => {
      if (!selectedPrd) return
      if (!editable || mode !== 'edit') {
        flash('评审模式只读，切到编辑再改')
        return
      }
      const nextSaved = patchCapability(annotations, anchor, nextFields)
      const nextCapabilities = buildCapabilities({
        prd: selectedPrd,
        flows,
        fields,
        prdText: fullPrd,
        saved: nextSaved
      })
      const nextPrd = withAllCapabilityBlocks(
        fullPrd,
        selectedPrd,
        nextCapabilities
      )
      setAnnotations(nextSaved)
      setFullPrd(nextPrd)
      window.clearTimeout(capabilityTimer.current)
      capabilityTimer.current = window.setTimeout(() => {
        Promise.all([
          saveText(
            featurePath(feature, 'annotations.json'),
            JSON.stringify(nextCapabilities, null, 2)
          ),
          saveText(featurePath(feature, 'prd.md'), nextPrd)
        ])
          .then(() => flash('能力卡已同步到 PRD'))
          .catch((err) =>
            flash('能力卡保存失败：' + (err as Error).message)
          )
      }, 350)
    },
    [
      annotations,
      editable,
      feature,
      fields,
      flash,
      flows,
      fullPrd,
      mode,
      selectedPrd
    ]
  )

  const selectPrd = useCallback(
    (categoryId: string, prd: CatalogPrd, keepTab = false) => {
      const next = { categoryId, prdId: prd.id }
      setPicking(false)
      setFocusStep(null)
      setPathIds(null)
      setFocusedNodeId('')
      setActiveFlowId(prd.flowId || flowIdForPrd(prd, flows))
      setSelection(next)
      writeHashSelection(next)
      if (!keepTab && rightTab !== 'flow') setRightTab('prd')
      if (!prd.demo) flash('这份 PRD 还没有关联原型')
      focusNext.current = true
      postLink([], false)
      window.setTimeout(() => {
        focusNext.current = false
      }, 900)
    },
    [flash, flows, postLink, rightTab]
  )

  const selectFunction = useCallback(
    (
      categoryId: string,
      prd: CatalogPrd,
      functionId: string,
      keepTab = true,
      focus?: { anchor: string; stepId: string },
      flowId?: string
    ) => {
      const fn = prd.functions?.find((item) => item.id === functionId)
      if (!fn) return
      const next = { categoryId, prdId: prd.id, functionId }
      setPicking(false)
      setFocusStep(focus || null)
      setPathIds(null)
      setFocusedNodeId('')
      const resolvedFlowId =
        flowId ||
        (prd.feature === feature
          ? functionFlowId(fn, flows)
          : fn.flowId || '')
      if (resolvedFlowId) setActiveFlowId(resolvedFlowId)
      setFlowView('flow')
      setSelection(next)
      writeHashSelection(next)
      if (!keepTab && rightTab !== 'flow') setRightTab('prd')
      if (!prd.demo) flash('这份 PRD 还没有关联原型')
      focusNext.current = true
      postLink(
        focus?.anchor ? [focus.anchor] : fn.anchors || prd.anchors || [],
        true
      )
      window.setTimeout(() => {
        focusNext.current = false
      }, 900)
    },
    [feature, flash, flows, postLink, rightTab]
  )

  const openFromAnchor = useCallback(
    async (pmId: string) => {
      const localFn = selectedPrd?.functions?.find((fn) =>
        fn.anchors?.includes(pmId)
      )
      const localPrd = selectedPrd?.anchors?.includes(pmId)
      const hit =
        localFn && selectedPrd && selection
          ? {
              categoryId: selection.categoryId,
              prd: selectedPrd,
              functionId: localFn.id
            }
          : localPrd && selectedPrd && selection
            ? { categoryId: selection.categoryId, prd: selectedPrd }
            : anchorLinks.get(pmId)
      if (!hit) {
        flash('这个元素还没关联 PRD')
        return
      }
      let targetFlows = flows
      let targetFlowId = activeFlow.id
      if (hit.prd.feature !== feature) {
        const [legacyRaw, flowsRaw] = await Promise.all([
          readText(featurePath(hit.prd.feature, 'flow.json')).catch(() => ''),
          readText(featurePath(hit.prd.feature, 'flows.json')).catch(() => '')
        ])
        targetFlows = parseFlows(legacyRaw, flowsRaw)
      }
      if (hit.functionId) {
        const fn = hit.prd.functions?.find(
          (item) => item.id === hit.functionId
        )
        if (fn) targetFlowId = functionFlowId(fn, targetFlows)
      }
      const stepCandidates = targetFlows.flatMap((flow) => {
        const incoming = new Set(flow.edges.map((edge) => edge.to))
        return flow.nodes
          .filter((node) => node.anchors?.includes(pmId))
          .map((node) => ({
            flow,
            node,
            entry: Boolean(node.entry) || !incoming.has(node.id)
          }))
      })
      const stepMatch =
        stepCandidates.find((item) => item.entry) || stepCandidates[0]
      const targetFlow =
        stepMatch?.flow ||
        targetFlows.find((item) => item.id === targetFlowId) ||
        targetFlows[0]
      const step = stepMatch?.node
      const stepFn = stepMatch?.flow
        ? hit.prd.functions?.find(
            (fn) => functionFlowId(fn, targetFlows) === stepMatch.flow.id
          )
        : undefined
      const functionId = stepFn?.id || hit.functionId
      const focus = { anchor: pmId, stepId: step?.id || '' }
      setFlowView('flow')
      setPathIds(null)
      setFocusedNodeId('')
      if (functionId) {
        selectFunction(
          hit.categoryId,
          hit.prd,
          functionId,
          true,
          focus,
          targetFlow?.id
        )
      } else {
        selectPrd(hit.categoryId, hit.prd, true)
        if (targetFlow?.id) setActiveFlowId(targetFlow.id)
        setFocusStep(focus)
        postLink(step?.anchors || [], true)
      }
      setRightTab(step ? 'flow' : 'prd')
    },
    [
      anchorLinks,
      activeFlow.id,
      feature,
      flash,
      flows,
      postLink,
      selectFunction,
      selectPrd,
      selectedPrd,
      selection
    ]
  )

  const startLinkPick = useCallback(() => {
    if (picking) {
      setPicking(false)
      flash('已取消关联')
      return
    }
    if (mode !== 'edit') {
      flash('评审模式只读，切到编辑再关联')
      return
    }
    setPicking(true)
    flash('去 Demo 里点一个元素')
  }, [picking, mode, flash])

  const applyLinkPick = useCallback(
    async (pmId: string) => {
      if (!selection) return
      const win = iframeRef.current?.contentWindow
      let route = ''
      let state = ''
      try {
        const url = new URL(win?.location.href || baseTarget)
        route = url.pathname
        state = url.searchParams.get('s') || ''
      } catch {
        return
      }
      const next = catalog.map((category) => {
        if (category.id !== selection.categoryId) return category
        return {
          ...category,
          prds: category.prds.map((prd) => {
            if (prd.id !== selection.prdId) return prd
            const anchors = new Set(prd.anchors || [])
            anchors.add(pmId)
            return {
              ...prd,
              demo: { route, ...(state ? { state } : {}) },
              anchors: Array.from(anchors)
            }
          })
        }
      })
      setCatalog(next)
      setPicking(false)
      try {
        await saveText(
          '.pm/catalog.json',
          JSON.stringify({ categories: next }, null, 2)
        )
        flash('已关联原型')
      } catch (err) {
        flash('关联失败：' + (err as Error).message)
      }
    },
    [baseTarget, catalog, flash, selection]
  )

  useEffect(() => {
    pickingRef.current = picking
  }, [picking])

  useEffect(() => {
    if (selectedPrd?.demo) {
      setHeldSource(demoTarget(baseTarget, selectedPrd.demo))
    }
  }, [baseTarget, selectedPrd])

  useEffect(() => {
    sendMode()
  }, [mode, sendMode])

  useEffect(() => {
    if (!selection || !selectedPrd) return
    postLink(linkAnchors, focusNext.current)
  }, [linkAnchors, selection, selectedPrd, postLink])

  useEffect(() => {
    if (selection) writeHashSelection(selection)
  }, [selection])

  useEffect(() => {
    setPrdEditing(false)
    setChangesEditing(false)
  }, [mode, selection?.prdId, selection?.functionId])

  useEffect(() => {
    const onHashChange = () => {
      const next = readHashSelection()
      if (!next) return
      const category = catalog.find((entry) => entry.id === next.categoryId)
      const prd = category?.prds.find((entry) => entry.id === next.prdId)
      if (!prd) return
      setSelection(next)
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [catalog])

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const win = iframeRef.current?.contentWindow
      if (!win || event.source !== win) return
      const data = event.data
      if (!data || data.source !== 'pm-demo') return
      if (data.type === 'pm:select') {
        if (!pickingRef.current) return
        const payload = data.payload || {}
        const pmId =
          payload.pmId ||
          (payload.anchor?.kind === 'data-pm-id'
            ? payload.anchor.value
            : '')
        if (pmId) {
          void applyLinkPick(pmId)
        } else {
          flash('这个元素没有 data-pm-id，换一个再点')
        }
      }
      if (data.type === 'pm:open-prd') {
        const pmId = String(data.pmId || '')
        if (pmId) void openFromAnchor(pmId)
      }
      if (data.type === 'pm:cap-save') {
        const anchor = String(data.anchor || '')
        if (anchor && data.fields) {
          applyCapabilityChange(anchor, data.fields)
        }
      }
      if (data.type === 'pm:ready') {
        sendMode()
        sendLink()
        sendMap()
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [
    anchorLinks,
    applyCapabilityChange,
    applyLinkPick,
    flash,
    openFromAnchor,
    sendMap,
    sendLink,
    sendMode
  ])

  useEffect(() => {
    sendMap()
  }, [sendMap])

  const onPrdChange = useCallback(
    (value: string) => {
      if (mode !== 'edit') return
      const current = activeFunction
        ? findSection(fullPrd, activeFunction.section)
        : null
      const nextFull = current ? replaceSection(fullPrd, current, value) : value
      setFullPrd(nextFull)
      window.clearTimeout(prdTimer.current)
      prdTimer.current = window.setTimeout(async () => {
        try {
          await saveText(featurePath(feature, 'prd.md'), nextFull)
          flash('PRD 已保存')
        } catch (err) {
          flash('PRD 保存失败：' + (err as Error).message)
        }
      }, 500)
    },
    [mode, activeFunction, fullPrd, feature, flash]
  )

  const onChangesChange = useCallback(
    (value: string) => {
      setChanges(value)
      if (!editable || mode !== 'edit') return
      window.clearTimeout(changesTimer.current)
      changesTimer.current = window.setTimeout(() => {
        saveText(featurePath(feature, 'changes.md'), value)
          .then(() => flash('变更已保存'))
          .catch((err) =>
            flash('变更保存失败：' + (err as Error).message)
          )
      }, 500)
    },
    [editable, feature, flash, mode]
  )

  const onFlowChange = useCallback(
    (nextFlow: FlowDoc) => {
      if (!editable || mode !== 'edit') return
      const next = flows.some((item) => item.id === nextFlow.id)
        ? flows.map((item) => (item.id === nextFlow.id ? nextFlow : item))
        : [...flows, nextFlow]
      setFlows(next)
      window.clearTimeout(flowTimer.current)
      flowTimer.current = window.setTimeout(() => {
        saveText(
          featurePath(feature, 'flows.json'),
          JSON.stringify({ flows: next }, null, 2)
        )
          .then(() => flash('流程已保存'))
          .catch((err) =>
            flash('流程保存失败：' + (err as Error).message)
          )
      }, 500)
    },
    [editable, feature, flash, flows, mode]
  )

  const handleIframeLoad = () => {
    setTimeout(() => {
      sendMode()
      sendLink(focusNext.current)
      sendMap()
      focusNext.current = false
    }, 120)
  }

  const exportInput = useMemo(
    () => ({
      title: selectedPrd?.title || featureName || feature,
      prd: withAllCapabilityBlocks(fullPrd, selectedPrd, capabilities),
      flows,
      fields,
      changes,
      functions: selectedPrd?.functions
    }),
    [
      capabilities,
      changes,
      feature,
      featureName,
      fields,
      flows,
      fullPrd,
      selectedPrd,
      selectedPrd?.title
    ]
  )

  const downloadMarkdown = useCallback(() => {
    const input = exportInput
    const name = input.title
      .replace(/[\\/:*?"<>|#\s]+/g, '-')
      .replace(/^-+|-+$/g, '')
    downloadText(
      `${name || 'PRD'}-全部内容.md`,
      buildBundleMarkdown(input)
    )
    flash('已下载 Markdown')
  }, [exportInput, flash])

  const closeReview = () => {
    if (EMBED && window.parent !== window) {
      window.parent.postMessage(
        { source: 'pm-workbench', type: 'pm:close' },
        '*'
      )
      return
    }
    window.location.href = '/'
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">PRD 工作台</div>
        <div
          className="review-title"
          title={
            featureDescription ||
            `${selectedPrd?.title || featureName}（${feature}）`
          }
        >
          <span className="review-name">
            {selectedPrd?.title || featureName || feature}
          </span>
        </div>
        <div className="top-actions">
          <div className="segmented" role="group" aria-label="画布缩放">
            <button
              className={zoomMode === 'fit' ? 'seg-btn active' : 'seg-btn'}
              onClick={() => setZoomMode('fit')}
            >
              适应窗口
            </button>
            <button
              className={zoomMode === '100' ? 'seg-btn active' : 'seg-btn'}
              onClick={() => setZoomMode('100')}
            >
              100%
            </button>
          </div>
          {editable ? (
            <div className="segmented" role="group" aria-label="交互模式">
              <button
                className={mode === 'edit' ? 'seg-btn active' : 'seg-btn'}
                onClick={() => setMode('edit')}
              >
                编辑
              </button>
              <button
                className={mode === 'review' ? 'seg-btn active' : 'seg-btn'}
                onClick={() => setMode('review')}
              >
                评审
              </button>
            </div>
          ) : (
            <span className="mode-readonly">评审 · 只读</span>
          )}
          <div className="segmented" role="group" aria-label="导出">
            <button
              className="seg-btn"
              onClick={downloadMarkdown}
              title="PRD、流程图、字段和变更合并成一个 Markdown"
            >
              下载 Markdown
            </button>
          </div>
          <button className="close-review" onClick={closeReview}>
            {EMBED ? '关闭' : '打开自检页'}
          </button>
        </div>
      </header>

      <div className="body">
        <aside className="left">
          <div className="left-title">
            <span>PRD 库</span>
            {editable && (
              <button
                className="icon-btn"
                title="新建文件夹"
                onClick={() =>
                  setDialog({ type: 'new-category', value: '' })
                }
              >
                +
              </button>
            )}
          </div>
          {catalog.length === 0 && (
            <div className="muted pad">还没有 PRD 目录</div>
          )}
          {catalog.map((category) => (
            <div key={category.id} className="group">
              <div className="group-head">
                <span className="group-title">
                  {category.pinned && (
                    <span className="pin-mark" title="已置顶">
                      ★
                    </span>
                  )}
                  {category.title}
                </span>
                {editable && (
                  <div className="row-menu">
                    <button
                      className="row-menu-btn"
                      title="文件夹操作"
                      onClick={() =>
                        setRowMenu(
                          rowMenu?.kind === 'category' &&
                            rowMenu.categoryId === category.id
                            ? null
                            : { kind: 'category', categoryId: category.id }
                        )
                      }
                    >
                      ⋯
                    </button>
                    {rowMenu?.kind === 'category' &&
                      rowMenu.categoryId === category.id && (
                        <div className="row-menu-pop">
                          <button
                            onClick={() => {
                              setDialog({
                                type: 'new-prd',
                                categoryId: category.id,
                                value: ''
                              })
                              setRowMenu(null)
                            }}
                          >
                            新建 PRD
                          </button>
                          <button
                            onClick={() => {
                              setDialog({
                                type: 'rename-category',
                                categoryId: category.id,
                                value: category.title
                              })
                              setRowMenu(null)
                            }}
                          >
                            重命名
                          </button>
                          <button
                            onClick={() =>
                              togglePinned('category', category.id)
                            }
                          >
                            {category.pinned ? '取消置顶' : '置顶'}
                          </button>
                          <button
                            className="danger"
                            onClick={() => {
                              setDialog({
                                type: 'delete-category',
                                categoryId: category.id
                              })
                              setRowMenu(null)
                            }}
                          >
                            删除文件夹
                          </button>
                        </div>
                      )}
                  </div>
                )}
              </div>
              {category.prds.map((prd) => {
                const active =
                  selection?.categoryId === category.id &&
                  selection?.prdId === prd.id
                return (
                  <div key={prd.id} className="prd-block">
                    <div className="prd-row">
                      <button
                        className={active ? 'chapter active' : 'chapter'}
                        onClick={() => {
                          selectPrd(category.id, prd)
                          const targetFlowId =
                            prd.feature === feature
                              ? flowIdForPrd(prd, flows)
                              : ''
                          if (targetFlowId) {
                            setActiveFlowId(targetFlowId)
                            setFlowView('flow')
                          }
                        }}
                        title={
                          prd.demo
                            ? `原型：${prd.demo.route || '/'}${
                                prd.demo.state ? `?s=${prd.demo.state}` : ''
                              }`
                            : '未关联原型'
                        }
                      >
                        <span
                          className={prd.demo ? 'dot on' : 'dot'}
                          aria-hidden="true"
                        />
                        <span className="chapter-text">
                          {prd.pinned && <span className="pin-mark">★</span>}
                          {prd.title}
                        </span>
                      </button>
                      {editable && (
                        <div className="row-menu">
                          <button
                            className="row-menu-btn"
                            title="PRD 操作"
                            onClick={() =>
                              setRowMenu(
                                rowMenu?.kind === 'prd' &&
                                  rowMenu.prdId === prd.id
                                  ? null
                                  : {
                                      kind: 'prd',
                                      categoryId: category.id,
                                      prdId: prd.id
                                    }
                              )
                            }
                          >
                            ⋯
                          </button>
                          {rowMenu?.kind === 'prd' &&
                            rowMenu.prdId === prd.id && (
                              <div className="row-menu-pop">
                                <button
                                  onClick={() => {
                                    setDialog({
                                      type: 'rename-prd',
                                      categoryId: category.id,
                                      prdId: prd.id,
                                      value: prd.title
                                    })
                                    setRowMenu(null)
                                  }}
                                >
                                  重命名
                                </button>
                                <button
                                  onClick={() =>
                                    togglePinned(
                                      'prd',
                                      category.id,
                                      prd.id
                                    )
                                  }
                                >
                                  {prd.pinned ? '取消置顶' : '置顶'}
                                </button>
                                <button
                                  className="danger"
                                  onClick={() => {
                                    setDialog({
                                      type: 'delete-prd',
                                      categoryId: category.id,
                                      prdId: prd.id
                                    })
                                    setRowMenu(null)
                                  }}
                                >
                                  删除 PRD
                                </button>
                              </div>
                            )}
                        </div>
                      )}
                    </div>
                    {active && !!prd.functions?.length && (
                      <div className="fn-list">
                        {prd.functions.map((fn) => {
                          const fnActive = selection?.functionId === fn.id
                          return (
                            <button
                              key={fn.id}
                              className={
                                fnActive ? 'fn-item active' : 'fn-item'
                              }
                              onClick={() =>
                                selectFunction(
                                  category.id,
                                  prd,
                                  fn.id,
                                  false
                                )
                              }
                              title={
                                fn.section
                                  ? `对应功能：${fn.section}`
                                  : fn.title
                              }
                            >
                              <span className="fn-bar" aria-hidden="true" />
                              <span className="fn-text">{fn.title}</span>
                              {!!fn.flow?.length && (
                                <span className="fn-count">
                                  {fn.flow.length} 步
                                </span>
                              )}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          ))}
        </aside>

        <main className="canvas-scroll" ref={canvasRef}>
          <div
            className="stage"
            style={{ width: DESIGN_WIDTH * scale, height: logicalHeight * scale }}
          >
            <iframe
              key={demoSource}
              ref={iframeRef}
              title="Demo"
              src={iframeSrc(demoSource)}
              style={{
                width: DESIGN_WIDTH,
                height: logicalHeight,
                transform: `scale(${scale})`
              }}
              onLoad={handleIframeLoad}
            />
          </div>
        </main>

        <aside className="right">
          <div className="tabs">
            {(
              [
                ['flow', '流程'],
                ['prd', 'PRD'],
                ['fields', '字段'],
                ['capabilities', '元素能力'],
                ['changes', '变更']
              ] as [RightTab, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                className={rightTab === key ? 'tab active' : 'tab'}
                onClick={() => setRightTab(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="right-body">
            {rightTab === 'prd' && (
              <div className="pane prd-pane">
                {((mode === 'edit' && editable) ||
                  (activeFunction && selectedPrd) ||
                  (selectedPrd && !selectedPrd.demo && mode === 'edit')) && (
                <div className="pane-actions">
                  {mode === 'edit' && editable && (
                    <button
                      className={prdEditing ? 'link-chip active' : 'link-chip'}
                      onClick={() => setPrdEditing((value) => !value)}
                    >
                      {prdEditing ? '完成' : '编辑正文'}
                    </button>
                  )}
                  {activeFunction && selectedPrd && (
                    <button
                      className="link-chip"
                      onClick={() =>
                        selectPrd(
                          selection?.categoryId || '',
                          selectedPrd,
                          true
                        )
                      }
                    >
                      整份 PRD
                    </button>
                  )}
                  {selectedPrd && !selectedPrd.demo && mode === 'edit' && (
                    <button
                      className={picking ? 'link-chip picking' : 'link-chip'}
                      onClick={startLinkPick}
                    >
                      {picking ? '点 Demo 元素…（取消）' : '关联当前页面'}
                    </button>
                  )}
                </div>
                )}
                {mode === 'edit' && editable && prdEditing ? (
                  <textarea
                    className="prd-editor"
                    value={
                      activeFunction && activeSection
                        ? activeSection.content
                        : fullPrd
                    }
                    onChange={(e) => onPrdChange(e.target.value)}
                    placeholder="这份 PRD 还没有内容"
                  />
                ) : (
                  <div className="markdown-body">
                    {activeFunction && activeSection ? (
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {stripCapabilityBlocks(activeSection.content)}
                      </ReactMarkdown>
                    ) : (
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {stripCapabilityBlocks(
                          fullPrd || '这份 PRD 还没有内容'
                        )}
                      </ReactMarkdown>
                    )}
                  </div>
                )}
              </div>
            )}

            {rightTab === 'flow' && (
              <div className="pane flow-pane">
                {flows.length > 1 && (
                  <div className="flow-switch">
                    <label className="flow-switch-label" htmlFor="flow-select">
                      流程
                    </label>
                    <select
                      id="flow-select"
                      className="flow-select"
                      value={
                        flowView === 'all' ? 'all' : activeFlow.id || 'all'
                      }
                      onChange={(event) => {
                        const value = event.target.value
                        if (value === 'all') {
                          setFlowView('all')
                          setFocusStep(null)
                          setPathIds(null)
                          setFocusedNodeId('')
                          postLink([], false)
                          return
                        }
                        const item = flows.find((flow) => flow.id === value)
                        if (!item) return
                        setFlowView('flow')
                        setActiveFlowId(item.id)
                        setFocusStep(null)
                        setPathIds(null)
                        setFocusedNodeId('')
                        postLink([], false)
                        if (
                          activeFunction &&
                          functionFlowId(activeFunction, flows) !== item.id
                        ) {
                          const next = {
                            categoryId: selection?.categoryId || '',
                            prdId: selection?.prdId || ''
                          }
                          setSelection(next)
                          writeHashSelection(next)
                        }
                      }}
                    >
                      <option value="all">总览 · {flows.length} 条流程</option>
                      {flowGroups.map((group) => (
                        <optgroup key={group.key} label={group.label}>
                          {group.flows.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.title}（{item.nodes.length} 步）
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                )}
                {flowView === 'all' ? (
                  <>
                    <FlowOverview
                      flows={flows}
                      activeFlowId={activeFlow.id}
                      onOpenFlow={(flowId, nodeId) => {
                        const targetFlow = flows.find(
                          (item) => item.id === flowId
                        )
                        const sourceNode = flows
                          .flatMap((item) => item.nodes)
                          .find((item) => item.id === nodeId)
                        const targetNode =
                          targetFlow?.nodes.find(
                            (item) => item.id === nodeId
                          ) ||
                          (sourceNode?.anchors?.length
                            ? targetFlow?.nodes.find((item) =>
                                item.anchors?.some((anchor) =>
                                  sourceNode.anchors?.includes(anchor)
                                )
                              )
                            : undefined)
                        const focusId = targetNode?.id || nodeId || ''
                        postLink(targetNode?.anchors || [], true)
                        setFlowView('flow')
                        setActiveFlowId(flowId)
                        setPathIds(null)
                        setFocusedNodeId(focusId)
                        setFocusStep(
                          focusId ? { anchor: '', stepId: focusId } : null
                        )
                      }}
                    />
                  </>
                ) : (
                  <>
                    <FlowEditor
                      flow={activeFlow}
                      editable={mode === 'edit' && editable}
                      highlightIds={flowHighlightIds}
                      focusedId={focusStep?.stepId || focusedNodeId}
                      onChange={onFlowChange}
                      onNodeClick={(id, chain) => {
                        const linked = nodeLinks.get(`${activeFlow.id}::${id}`)
                        if (linked?.functionId) {
                          selectFunction(
                            linked.categoryId,
                            linked.prd,
                            linked.functionId
                          )
                        } else if (linked) {
                          selectPrd(linked.categoryId, linked.prd, true)
                        }
                        const node = activeFlow.nodes.find(
                          (item) => item.id === id
                        )
                        setFocusStep(null)
                        postLink(node?.anchors || [], true)
                        setFlowView('flow')
                        setPathIds(chain)
                        setFocusedNodeId(id)
                      }}
                      onPaneClick={() => {
                        postLink([], false)
                        setPathIds(null)
                        setFocusedNodeId('')
                      }}
                    />
                  </>
                )}
              </div>
            )}

            {rightTab === 'fields' && (
              <div className="pane">
                {fieldFunction ? (
                  <>
                    <div className="pane-head">
                      <span>{fieldFunction.title}</span>
                      <span>{visibleFields.length} 个字段</span>
                    </div>
                    {visibleFields.length > 0 ? (
                      <table className="table">
                        <thead>
                          <tr>
                            <th>字段</th>
                            <th>类型</th>
                            <th>必填</th>
                            <th>枚举</th>
                            <th>默认</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visibleFields.map((field) => (
                            <tr key={field.name}>
                              <td>{field.name}</td>
                              <td>{field.type}</td>
                              <td>{field.required}</td>
                              <td>{field.enum || '-'}</td>
                              <td>{field.default || '-'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <div className="muted pad">这个功能没有关联字段</div>
                    )}
                  </>
                ) : (
                  <div className="muted pad">
                    先选择左侧功能，或右侧流程，再看对应字段
                  </div>
                )}
              </div>
            )}

            {rightTab === 'capabilities' && (
              <div className="pane cap-pane">
                {selectedPrd ? (
                  <CapabilityPanel
                    capabilities={capabilities}
                    anchors={
                      activeFunction?.anchors || selectedPrd.anchors || []
                    }
                    editable={mode === 'edit' && editable}
                    open={Boolean(activeFunction)}
                    onChange={applyCapabilityChange}
                  />
                ) : (
                  <p className="cap-empty">左侧选择一份 PRD 后查看元素能力</p>
                )}
              </div>
            )}

            {rightTab === 'changes' && (
              <div className="pane prd-pane">
                {mode === 'edit' && editable && (
                  <div className="pane-actions">
                    <button
                      className={
                        changesEditing ? 'link-chip active' : 'link-chip'
                      }
                      onClick={() => setChangesEditing((value) => !value)}
                    >
                      {changesEditing ? '完成' : '编辑变更'}
                    </button>
                  </div>
                )}
                {mode === 'edit' && editable && changesEditing ? (
                  <textarea
                    className="prd-editor"
                    value={changes}
                    onChange={(event) => onChangesChange(event.target.value)}
                    placeholder="这份 PRD 还没有变更记录"
                  />
                ) : (
                  <div className="markdown-body">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {changes || '还没有变更记录'}
                    </ReactMarkdown>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
      {dialog && (
        <div
          className="modal-mask"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDialog(null)
          }}
        >
          <div className="modal">
            <div className="modal-title">
              {dialog.type === 'new-category'
                ? '新建文件夹'
                : dialog.type === 'rename-category'
                  ? '重命名文件夹'
                  : dialog.type === 'new-prd'
                    ? '新建 PRD'
                    : dialog.type === 'rename-prd'
                      ? '重命名 PRD'
                      : dialog.type === 'delete-category'
                        ? '删除文件夹'
                        : '删除 PRD'}
            </div>
            {dialog.type === 'delete-category' ||
            dialog.type === 'delete-prd' ? (
              <div className="modal-text">
                {dialog.type === 'delete-category'
                  ? '这个文件夹和里面的 PRD 会从左侧移除，文件会移到 .pm/.trash，不会直接丢失。'
                  : '这份 PRD 会从左侧移除，功能文件夹会移到 .pm/.trash，不会直接丢失。'}
              </div>
            ) : (
              <input
                className="modal-input"
                autoFocus
                value={dialog.value}
                placeholder={
                  dialog.type === 'new-category'
                    ? '例如：客户管理'
                    : '输入名称'
                }
                onChange={(event) =>
                  setDialog({ ...dialog, value: event.target.value })
                }
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void confirmDialog()
                  if (event.key === 'Escape') setDialog(null)
                }}
              />
            )}
            <div className="modal-actions">
              <button className="modal-btn" onClick={() => setDialog(null)}>
                取消
              </button>
              <button
                className={
                  dialog.type === 'delete-category' ||
                  dialog.type === 'delete-prd'
                    ? 'modal-btn danger'
                    : 'modal-btn primary'
                }
                onClick={() => void confirmDialog()}
              >
                {dialog.type === 'delete-category' ||
                dialog.type === 'delete-prd'
                  ? '确认删除'
                  : '确定'}
              </button>
            </div>
          </div>
        </div>
      )}
      {status && <div className="status">{status}</div>}
    </div>
  )
}
