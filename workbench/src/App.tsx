import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import FlowEditor from './FlowEditor'
import FlowOverview from './FlowOverview'
import {
  buildAllFlowsMarkdown,
  buildFlowMarkdown,
  buildBundleMarkdown,
  buildBundleZip,
  downloadBlob,
  downloadText
} from './export'
import {
  type CatalogCategory,
  type CatalogPrd,
  type FieldDef,
  type FlowDoc,
  type FlowNode,
  demoTarget,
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

type RightTab = 'prd' | 'flow' | 'fields' | 'changes'
type WorkMode = 'edit' | 'review'

const DEFAULT_FEATURE = 'F-2026-1205-ticket'
const DESIGN_WIDTH = 1440
const PARAMS = new URLSearchParams(window.location.search)
const URL_TARGET = PARAMS.get('target')
const EMBED = PARAMS.get('embed') === '1'
const DEV = Boolean((import.meta as any).env?.DEV)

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
  return `# ${title} · PRD

## 文档信息

| 项 | 内容 |
| --- | --- |
| 功能 ID | ${feature} |
| 状态 | 草案 |
| 负责人 | 待确认 |
| 原型 | 未关联 |

## 修订记录

| 日期 | 版本 | 修改人 | 说明 |
| --- | --- | --- | --- |
| - | v0.1 | 待确认 | 新建 PRD |

## 一、概述

### 1.1 需求背景

待补充：要解决的问题和现有证据。

### 1.2 需求目标

待补充：本期目标、成功指标和非目标。

### 1.3 一句话描述

待补充。

### 1.4 范围边界

本期包含：

1. 待补充。

本期不包含：

- 待补充。

### 1.5 关键假设

- 待补充。

### 1.6 名词术语

| 术语 | 释义 |
| --- | --- |
| 待补充 | 待补充 |

### 1.7 参考资料

待补充。

#### 1.7.1 预调研

| 项 | 内容 |
| --- | --- |
| 现有入口 | 待确认 |
| 现有页面/组件 | 待确认 |
| 现有数据/接口 | 待确认 |
| 相似页面/设计规范 | 待确认 |
| 约束/不能动 | 待确认 |
| 待确认 | 待确认 |

## 二、需求总览

### 2.1 需求清单

| 需求编号 | 需求名称 | 需求简述 | 优先级 | 对应章节 |
| --- | --- | --- | --- | --- |
| REQ-001 | 待补充 | 待补充 | P0 | 4.1 |

### 2.2 需求间关系

待补充；没有就写「无」。

### 2.3 流程总览

| 流程 ID | 流程名称 | 所属功能 | 起始节点 | 结束节点 |
| --- | --- | --- | --- | --- |
| FLOW-001 | 待补充 | 4.1 | - | - |

### 2.4 需求追踪表

| 需求 | 功能段 | 流程 ID | flow 节点 | 页面锚点 data-pm-id | 验收场景 | 字段 |
| --- | --- | --- | --- | --- | --- | --- |
| REQ-001 | 4.1 | FLOW-001 | - | 待关联 | 待补充 | 待补充 |

## 三、用户与场景分析

### 3.1 目标用户

| 角色 | 角色说明 | 典型场景 |
| --- | --- | --- |
| 待补充 | 待补充 | 待补充 |

### 3.2 现状与痛点

待补充。

### 3.3 用户故事

1. 作为【角色】，我希望【功能】，以便【价值】。

## 四、需求详细描述

### 4.1 待补充

#### 4.1.1 功能概述

待补充。

#### 4.1.2 功能摘要

待补充。

#### 4.1.3 功能路径

待补充。

#### 4.1.4 用户角色与权限

| 角色 | 可用范围 | 备注 |
| --- | --- | --- |
| 待补充 | 待补充 | 待补充 |

#### 4.1.5 使用场景与用户故事

优先级：P0

- 起始数据：待补充。
- 只做这一条：待补充。
- 能看到的结果：待补充。

#### 4.1.6 业务流程

> 对应流程：FLOW-001（待补充）· 节点 待补充 → 待补充。

待补充。

#### 4.1.7 功能详细描述

待补充。

## 五、非功能需求

待补充。

## 六、数据需求

待补充。

## 七、发布计划与风险

待补充。

## 待澄清事项

1. 待补充。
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

  const [fullPrd, setFullPrd] = useState('')
  const [flows, setFlows] = useState<FlowDoc[]>([])
  const [activeFlowId, setActiveFlowId] = useState('')
  const [flowView, setFlowView] = useState<'flow' | 'all'>('flow')
  const [pathIds, setPathIds] = useState<string[] | null>(null)
  const [focusedNodeId, setFocusedNodeId] = useState('')
  const [fields, setFields] = useState<FieldDef[]>([])
  const [changes, setChanges] = useState('')
  const [selection, setSelection] = useState<Selection | null>(null)
  const [rightTab, setRightTab] = useState<RightTab>('prd')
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
    URL_TARGET || 'http://127.0.0.1:5179'
  )
  const [heldSource, setHeldSource] = useState('')

  const iframeRef = useRef<HTMLIFrameElement>(null)
  const canvasRef = useRef<HTMLDivElement>(null)
  const prdTimer = useRef<number | undefined>(undefined)
  const flowTimer = useRef<number | undefined>(undefined)
  const statusTimer = useRef<number | undefined>(undefined)
  const focusNext = useRef(false)
  const pickingRef = useRef(false)
  const [exporting, setExporting] = useState(false)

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
  const linkedAnchors = activeFunction?.anchors
    ? activeFunction.anchors
    : selectedPrd?.anchors || []
  const activeFlow = useMemo(
    () =>
      flows.find((item) => item.id === activeFlowId) ||
      flows[0] || { id: '', title: '未命名流程', nodes: [], edges: [] },
    [activeFlowId, flows]
  )
  const flow = activeFlow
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
    if (!selectedPrd || !selectedCategory) return map
    for (const fn of selectedPrd.functions || []) {
      const flowId = functionFlowId(fn, flows)
      if (flowId !== activeFlow.id) continue
      for (const nodeId of fn.flow || []) {
        map.set(`${flowId}::${nodeId}`, {
          categoryId: selectedCategory.id,
          prd: selectedPrd,
          functionId: fn.id
        })
      }
    }
    return map
  }, [activeFlow.id, flows, selectedCategory, selectedPrd])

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
    readText('.pm/config')
      .then((raw) => {
        const cfg = parseJson<{ target?: string }>(raw, {})
        if (cfg.target && !URL_TARGET) {
          setBaseTarget(cfg.target)
        }
      })
      .catch(() => undefined)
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
          PARAMS.get('feature') || localStorage.getItem('pm.feature')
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
  }, [initialFeature])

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
      readText(featurePath(featureId, 'changes.md')).catch(() => '')
    ]).then(([metaRaw, prd, flowRaw, flowsRaw, fieldsRaw, changesRaw]) => {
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

  const sendLink = useCallback(
    (focus = false) => {
      postLink(linkedAnchors, focus)
    },
    [postLink, linkedAnchors]
  )

  const sendMap = useCallback(() => {
    const win = iframeRef.current?.contentWindow
    if (!win) return
    win.postMessage(
      {
        source: 'pm-workbench',
        type: 'pm:map',
        ids: Array.from(anchorLinks.keys())
      },
      '*'
    )
  }, [anchorLinks])

  const selectPrd = useCallback(
    (categoryId: string, prd: CatalogPrd, keepTab = false) => {
      const next = { categoryId, prdId: prd.id }
      setPicking(false)
      setFocusStep(null)
      setPathIds(null)
      setFocusedNodeId('')
      setActiveFlowId(prd.flowId || '')
      setSelection(next)
      writeHashSelection(next)
      if (!keepTab && rightTab !== 'flow') setRightTab('prd')
      if (!prd.demo) flash('这份 PRD 还没有关联原型')
      focusNext.current = true
      postLink(prd.anchors || [], true)
      window.setTimeout(() => {
        focusNext.current = false
      }, 900)
    },
    [flash, postLink, rightTab]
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
      setSelection(next)
      writeHashSelection(next)
      if (!keepTab) setRightTab('prd')
      if (!prd.demo) flash('这份 PRD 还没有关联原型')
      focusNext.current = true
      postLink(fn.anchors ? fn.anchors : prd.anchors || [], true)
      window.setTimeout(() => {
        focusNext.current = false
      }, 900)
    },
    [feature, flash, flows, postLink]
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
      const targetFlow =
        targetFlows.find((item) => item.id === targetFlowId) || targetFlows[0]
      const step = targetFlow?.nodes.find((node) =>
        node.anchors?.includes(pmId)
      )
      const focus = { anchor: pmId, stepId: step?.id || '' }
      setFlowView('flow')
      setPathIds(null)
      setFocusedNodeId('')
      if (hit.functionId) {
        selectFunction(
          hit.categoryId,
          hit.prd,
          hit.functionId,
          true,
          focus,
          targetFlow?.id
        )
      } else {
        selectPrd(hit.categoryId, hit.prd, true)
        if (targetFlow?.id) setActiveFlowId(targetFlow.id)
        setFocusStep(focus)
      }
      setRightTab(step ? 'flow' : 'prd')
    },
    [
      anchorLinks,
      activeFlow.id,
      feature,
      flash,
      flows,
      selectFunction,
      selectPrd,
      selectedPrd,
      selection
    ]
  )

  const focusDemo = useCallback(() => {
    if (!selectedPrd?.demo) return
    sendLink(true)
  }, [selectedPrd, sendLink])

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
    postLink(linkedAnchors, focusNext.current)
  }, [selection, selectedPrd, postLink, linkedAnchors])

  useEffect(() => {
    if (selection) writeHashSelection(selection)
  }, [selection])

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
      focusNext.current = false
    }, 120)
  }

  const exportInput = useMemo(
    () => ({
      title: selectedPrd?.title || featureName || feature,
      prd: fullPrd,
      flows,
      fields,
      changes
    }),
    [changes, feature, featureName, fields, flows, fullPrd, selectedPrd?.title]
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

  const downloadFlowMarkdown = useCallback(() => {
    const name = `${activeFlow.id}-${activeFlow.title}`
      .replace(/[\\/:*?"<>|#\s]+/g, '-')
      .replace(/^-+|-+$/g, '')
    downloadText(
      `${name || 'flow'}.md`,
      buildFlowMarkdown(activeFlow)
    )
    flash('已下载本流程 Markdown')
  }, [activeFlow, flash])

  const downloadAllFlowsMarkdown = useCallback(() => {
    const name = `${exportInput.title}-全部流程`
      .replace(/[\\/:*?"<>|#\s]+/g, '-')
      .replace(/^-+|-+$/g, '')
    downloadText(
      `${name || '全部流程'}.md`,
      buildAllFlowsMarkdown({
        title: exportInput.title,
        flows
      })
    )
    flash(`已下载 ${flows.length} 条流程的 Markdown`)
  }, [exportInput.title, flash, flows])

  const downloadBundle = useCallback(async () => {
    if (exporting) return
    setExporting(true)
    try {
      const blob = await buildBundleZip(exportInput)
      const name = exportInput.title
        .replace(/[\\/:*?"<>|#\s]+/g, '-')
        .replace(/^-+|-+$/g, '')
      downloadBlob(`${name || 'PRD'}-交付包.zip`, blob)
      flash('已下载交付包')
    } catch (err) {
      flash('下载失败：' + (err as Error).message)
    } finally {
      setExporting(false)
    }
  }, [exportInput, exporting, flash])

  const closeReview = () => {
    if (EMBED && window.parent !== window) {
      window.parent.postMessage(
        { source: 'pm-workbench', type: 'pm:close' },
        '*'
      )
      return
    }
    window.location.href = demoSource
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
            <button
              className="seg-btn"
              onClick={downloadBundle}
              disabled={exporting}
              title="打包成一个文件夹，包含 Markdown、流程图和结构化数据"
            >
              {exporting ? '打包中…' : '下载交付包'}
            </button>
          </div>
          <button className="close-review" onClick={closeReview}>
            {EMBED ? '关闭' : '去 Demo'}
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
                        onClick={() => selectPrd(category.id, prd)}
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
                                  ? `对应章节：${fn.section}`
                                  : fn.title
                              }
                            >
                              <span className="fn-bar" aria-hidden="true" />
                              <span className="fn-text">{fn.title}</span>
                              {!!fn.flow?.length && (
                                <span className="fn-count">
                                  {fn.flow.length} 步
                                  {fn.flowId ? ` · ${fn.flowId}` : ''}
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
          <div className="left-foot">
            <div className="muted">
              {catalog.reduce(
                (total, category) => total + category.prds.length,
                0
              )}{' '}
              份 PRD · 已关联{' '}
              {catalog.reduce(
                (total, category) =>
                  total + category.prds.filter((prd) => !!prd.demo).length,
                0
              )}
            </div>
            <div className="left-hint">
              {mode === 'edit'
                ? '编辑中：PRD 可改，Demo 可正常操作'
                : '评审中：内容只读，Demo 可正常操作'}
            </div>
          </div>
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
          {flows.length > 1 && (
            <div className="flow-switch">
              <span className="flow-switch-label">当前流程</span>
              <div className="flow-switch-tabs">
                <button
                  className={
                    flowView === 'all'
                      ? 'flow-switch-btn active'
                      : 'flow-switch-btn'
                  }
                  onClick={() => {
                    setFlowView('all')
                    setFocusStep(null)
                    setPathIds(null)
                    setFocusedNodeId('')
                  }}
                  title={`${flows.length} 条流程串在一起看`}
                >
                  全部
                </button>
                {flows.map((item) => (
                  <button
                    key={item.id}
                    className={
                      flowView === 'flow' && item.id === activeFlow.id
                        ? 'flow-switch-btn active'
                        : 'flow-switch-btn'
                    }
                    onClick={() => {
                      setFlowView('flow')
                      setActiveFlowId(item.id)
                      setFocusStep(null)
                      setPathIds(null)
                      setFocusedNodeId('')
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
                    title={`${item.id} · ${item.nodes.length} 步`}
                  >
                    {item.title}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="tabs">
            {(
              [
                ['prd', 'PRD'],
                ['flow', '流程'],
                ['fields', '字段'],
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
              <div className="pane">
                <div className="crumb">
                  <span className="crumb-muted">
                    {selectedCategory?.title || 'PRD'}
                  </span>
                  <span className="crumb-sep">/</span>
                  <span className="crumb-strong">
                    {selectedPrd?.title || featureName || '未选择'}
                  </span>
                  {activeFunction && (
                    <>
                      <span className="crumb-sep">/</span>
                      <span className="crumb-strong">
                        {activeFunction.title}
                      </span>
                    </>
                  )}
                  <div className="crumb-actions">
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
                    {selectedPrd &&
                      (selectedPrd.demo ? (
                        <button className="link-chip on" onClick={focusDemo}>
                          已关联原型
                        </button>
                      ) : mode === 'edit' ? (
                        <button
                          className={
                            picking ? 'link-chip picking' : 'link-chip'
                          }
                          onClick={startLinkPick}
                        >
                          {picking ? '点 Demo 元素…（取消）' : '关联当前页面'}
                        </button>
                      ) : (
                        <span className="muted mini">未关联原型</span>
                      ))}
                  </div>
                </div>
                <div className="pane-head">
                  <span>
                    {activeFunction ? '功能说明' : 'PRD 正文'}
                    {activeFunction &&
                      (activeSection ? (
                        <span className="sec-name">
                          {' '}
                          · {activeSection.title}
                        </span>
                      ) : (
                        <span className="sec-name"> · 未找到章节，显示整份</span>
                      ))}
                  </span>
                  <span className="muted mini">
                    {mode === 'edit' ? '编辑中 · 停手 500ms 自动保存' : '评审中 · 只读'}
                  </span>
                </div>
                {mode === 'edit' && editable ? (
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
                        {activeSection.content}
                      </ReactMarkdown>
                    ) : (
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {fullPrd || '这份 PRD 还没有内容'}
                      </ReactMarkdown>
                    )}
                  </div>
                )}
              </div>
            )}

            {rightTab === 'flow' && (
              <div className="pane flow-pane">
                <div className="pane-head">
                  <span>
                    {flowView === 'all'
                      ? `全部流程 · ${flows.length} 条`
                      : `流程图 · ${activeFlow.title}`}
                    {mode === 'edit' && editable && (
                      <span className="sec-name"> · 编辑中 · 自动保存</span>
                    )}
                  </span>
                  <button
                    className="flow-download"
                    onClick={
                      flowView === 'all'
                        ? downloadAllFlowsMarkdown
                        : downloadFlowMarkdown
                    }
                    title={
                      flowView === 'all'
                        ? '把所有流程导出成一个 Markdown（含 Mermaid 流程图）'
                        : '把当前流程导出成 Markdown（含 Mermaid 流程图）'
                    }
                  >
                    {flowView === 'all' ? '下载全部流程 .md' : '下载流程 .md'}
                  </button>
                </div>
                {flowView === 'all' ? (
                  <>
                    <div className="flow-tip">
                      {selectedPrd?.title || featureName} 的 {flows.length}{' '}
                      条流程串在一起；点节点进入对应流程并高亮这一步。
                    </div>
                    <FlowOverview
                      flows={flows}
                      activeFlowId={activeFlow.id}
                      onOpenFlow={(flowId, nodeId) => {
                        setFlowView('flow')
                        setActiveFlowId(flowId)
                        setPathIds(null)
                        setFocusedNodeId(nodeId || '')
                        setFocusStep(
                          nodeId ? { anchor: '', stepId: nodeId } : null
                        )
                      }}
                    />
                  </>
                ) : (
                  <>
                    <div className="flow-tip">
                      {activeFunction
                        ? `当前功能：${activeFunction.title}；橙框是它经过的步骤，点节点会高亮这一整串流程`
                        : selectedPrd
                          ? `当前 PRD：${selectedPrd.title}；点节点会高亮这一整串流程`
                          : '点左侧 PRD 后，这里会高亮对应步骤'}
                    </div>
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
                        setFlowView('flow')
                        setPathIds(chain)
                        setFocusedNodeId(id)
                      }}
                      onPaneClick={() => {
                        setPathIds(null)
                        setFocusedNodeId('')
                      }}
                    />
                    <div className="flow-tip">
                      {mode === 'edit' && editable
                        ? '拖动节点改位置 · 双击文字改 · 从圆点拖到空白处直接生成下一步 · Delete 删选中'
                        : '评审模式：可缩放、拖动查看，不能改内容'}
                    </div>
                  </>
                )}
              </div>
            )}

            {rightTab === 'fields' && (
              <div className="pane">
                <div className="pane-head">字段字典</div>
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
                    {fields.map((field) => (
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
              </div>
            )}

            {rightTab === 'changes' && (
              <div className="pane">
                <div className="pane-head">本次变更</div>
                <pre className="code changes">{changes}</pre>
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
                    ? '例如：工单服务'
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
