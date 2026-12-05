import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import {
  type Annotation,
  type CatalogCategory,
  type CatalogPrd,
  type FieldDef,
  type Flow,
  type SelectedElement,
  demoTarget,
  findSection,
  parseCatalog,
  readText,
  replaceSection,
  sameAnchor,
  saveText
} from './pm'

type RightTab = 'prd' | 'flow' | 'fields' | 'changes'
type WorkMode = 'edit' | 'review'

const DEFAULT_FEATURE = 'F-2026-1205-ticket'
const DESIGN_WIDTH = 1440
const PARAMS = new URLSearchParams(window.location.search)
const URL_TARGET = PARAMS.get('target')
const EMBED = PARAMS.get('embed') === '1'

interface Rect {
  left: number
  top: number
  width: number
  height: number
}

interface Bubble {
  selected: SelectedElement
  rect: Rect
  existingId: string
}

interface Pin {
  id: string
  index: number
  x: number
  y: number
  label: string
}

interface Selection {
  categoryId: string
  prdId: string
  functionId?: string
}

function featurePath(feature: string, file: string) {
  return `.pm/features/${feature}/${file}`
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
  const [flow, setFlow] = useState<Flow>({ nodes: [], edges: [] })
  const [fields, setFields] = useState<FieldDef[]>([])
  const [changes, setChanges] = useState('')
  const [selection, setSelection] = useState<Selection | null>(null)
  const [annotations, setAnnotations] = useState<Annotation[]>([])
  const [rightTab, setRightTab] = useState<RightTab>('prd')
  const [bubble, setBubble] = useState<Bubble | null>(null)
  const [picking, setPicking] = useState(false)
  const [noteDraft, setNoteDraft] = useState('')
  const [editingNote, setEditingNote] = useState(false)
  const [status, setStatus] = useState('')
  const [pins, setPins] = useState<Pin[]>([])
  const [scale, setScale] = useState(1)
  const [logicalHeight, setLogicalHeight] = useState(900)
  const [zoomMode, setZoomMode] = useState<'fit' | '100'>('fit')
  const [mode, setMode] = useState<WorkMode>('edit')
  const [baseTarget, setBaseTarget] = useState(
    URL_TARGET || 'http://127.0.0.1:5179'
  )
  const [heldSource, setHeldSource] = useState('')

  const iframeRef = useRef<HTMLIFrameElement>(null)
  const canvasRef = useRef<HTMLDivElement>(null)
  const annotationsRef = useRef<Annotation[]>([])
  const scaleRef = useRef(1)
  const prdTimer = useRef<number | undefined>(undefined)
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
  const linkedAnchors =
    activeFunction?.anchors?.length
      ? activeFunction.anchors
      : selectedPrd?.anchors || []
  const linkedFlowIds =
    activeFunction?.flow?.length
      ? activeFunction.flow
      : selectedPrd?.flow || []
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
        for (const nodeId of prd.flow || []) {
          if (!map.has(nodeId)) map.set(nodeId, { categoryId: category.id, prd })
        }
        for (const fn of prd.functions || []) {
          for (const nodeId of fn.flow || []) {
            map.set(nodeId, {
              categoryId: category.id,
              prd,
              functionId: fn.id
            })
          }
        }
      }
    }
    return map
  }, [catalog])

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
    setBubble(null)
    setPicking(false)
    Promise.all([
      readText(featurePath(featureId, 'feature.json')).catch(() => '{}'),
      readText(featurePath(featureId, 'prd.md')).catch(() => ''),
      readText(featurePath(featureId, 'flow.json')).catch(() => ''),
      readText(featurePath(featureId, 'fields.json')).catch(() => ''),
      readText(featurePath(featureId, 'changes.md')).catch(() => ''),
      readText(featurePath(featureId, 'annotations.json')).catch(() => '[]')
    ]).then(([metaRaw, prd, flowRaw, fieldsRaw, changesRaw, annRaw]) => {
      if (cancelled) return
      const meta = parseJson<{ name?: string; description?: string }>(
        metaRaw,
        {}
      )
      setFeatureName(meta.name || featureId)
      setFeatureDescription(meta.description || '')
      setFullPrd(prd)
      setFlow(parseJson<Flow>(flowRaw, { nodes: [], edges: [] }))
      setFields(parseJson<FieldDef[]>(fieldsRaw, []))
      setChanges(changesRaw)
      const anns = parseJson<Annotation[]>(annRaw, [])
      annotationsRef.current = anns
      setAnnotations(anns)
      setPins([])
      setTimeout(() => recomputePins(anns), 120)
    })
    return () => {
      cancelled = true
    }
  }, [selectedPrd?.feature])

  useEffect(() => {
    scaleRef.current = scale
  }, [scale])

  const recomputePins = useCallback((list?: Annotation[]) => {
    const anns = list ?? annotationsRef.current
    const win = iframeRef.current?.contentWindow as any
    if (!win || typeof win.__pmLocate !== 'function') {
      setPins([])
      return
    }
    const k = scaleRef.current
    const next: Pin[] = []
    anns.forEach((a, index) => {
      try {
        const rect = win.__pmLocate(a.anchor)
        if (!rect || rect.width <= 0) return
        if (rect.left + rect.width < 0 || rect.top + rect.height < 0) return
        next.push({
          id: a.id,
          index: index + 1,
          x: rect.left * k,
          y: rect.top * k,
          label: a.elementLabel
        })
      } catch {
        /* ignore locate failures */
      }
    })
    setPins(next)
  }, [])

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
      requestAnimationFrame(() => recomputePins())
    }
    recalc()
    const observer = new ResizeObserver(recalc)
    observer.observe(el)
    return () => observer.disconnect()
  }, [zoomMode, recomputePins])

  const locateRect = useCallback((anchor: SelectedElement['anchor']) => {
    const win = iframeRef.current?.contentWindow as any
    if (!win || typeof win.__pmLocate !== 'function') return null
    try {
      const rect = win.__pmLocate(anchor) as Rect | null
      if (!rect || rect.width <= 0 || rect.height <= 0) return null
      return rect
    } catch {
      return null
    }
  }, [])

  const noteOf = useCallback((ann: Annotation) => {
    if (ann.note && ann.note.trim()) return ann.note
    return (
      [
        ['触发', ann.trigger],
        ['前置', ann.precondition],
        ['反馈', ann.feedback],
        ['跳转', ann.jump],
        ['异常', ann.exception]
      ] as [string, string][]
    )
      .filter(([, value]) => value && value.trim())
      .map(([label, value]) => `${label}：${value}`)
      .join('\n')
  }, [])

  const openBubble = useCallback(
    (payload: SelectedElement) => {
      const existing = annotationsRef.current.find((a) =>
        sameAnchor(a.anchor, payload.anchor)
      )
      const rect = locateRect(payload.anchor)
      if (!rect) {
        flash('没定位到这个元素，刷新 Demo 后再试')
        return
      }
      setBubble({
        selected: payload,
        rect,
        existingId: existing?.id || ''
      })
      setNoteDraft(existing ? noteOf(existing) : '')
      setEditingNote(!existing)
      setRightTab('prd')
    },
    [flash, locateRect, noteOf]
  )

  const refreshBubble = useCallback(() => {
    setBubble((prev) => {
      if (!prev) return prev
      const rect = locateRect(prev.selected.anchor)
      return rect ? { ...prev, rect } : prev
    })
  }, [locateRect])

  const sendMode = useCallback(() => {
    const win = iframeRef.current?.contentWindow
    if (!win) return
    win.postMessage(
      { source: 'pm-workbench', type: 'pm:mode', annotate: mode === 'edit' },
      '*'
    )
  }, [mode])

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

  const selectPrd = useCallback(
    (categoryId: string, prd: CatalogPrd, keepTab = false) => {
      const next = { categoryId, prdId: prd.id }
      setPicking(false)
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
      keepTab = true
    ) => {
      const fn = prd.functions?.find((item) => item.id === functionId)
      if (!fn) return
      const next = { categoryId, prdId: prd.id, functionId }
      setPicking(false)
      setSelection(next)
      writeHashSelection(next)
      if (!keepTab) setRightTab('prd')
      if (!prd.demo) flash('这份 PRD 还没有关联原型')
      focusNext.current = true
      postLink(fn.anchors?.length ? fn.anchors : prd.anchors || [], true)
      window.setTimeout(() => {
        focusNext.current = false
      }, 900)
    },
    [flash, postLink]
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
    if (mode !== 'edit') setMode('edit')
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
    if (mode !== 'edit') setBubble(null)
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
    recomputePins()
    refreshBubble()
  }, [scale, logicalHeight, annotations, recomputePins, refreshBubble])

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const win = iframeRef.current?.contentWindow
      if (!win || event.source !== win) return
      const data = event.data
      if (!data || data.source !== 'pm-demo') return
      if (data.type === 'pm:select') {
        const payload = data.payload as SelectedElement
        const pmId =
          payload.pmId ||
          (payload.anchor.kind === 'data-pm-id' ? payload.anchor.value : '')
        if (pickingRef.current) {
          if (pmId) {
            void applyLinkPick(pmId)
          } else {
            flash('这个元素没有 data-pm-id，换一个再点')
          }
          return
        }
        const local = pmId
          ? selectedPrd?.functions?.find((fn) =>
              fn.anchors?.includes(pmId)
            )
          : undefined
        if (local && selectedPrd && selection) {
          selectFunction(selection.categoryId, selectedPrd, local.id)
        } else {
          const hit = pmId ? anchorLinks.get(pmId) : undefined
          if (hit?.functionId) {
            selectFunction(hit.categoryId, hit.prd, hit.functionId)
          } else if (hit) {
            selectPrd(hit.categoryId, hit.prd, true)
          }
        }
        openBubble(payload)
      }
      if (data.type === 'pm:ready') {
        sendMode()
        sendLink()
      }
      if (data.type === 'pm:viewport') {
        recomputePins()
        refreshBubble()
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [
    anchorLinks,
    applyLinkPick,
    flash,
    openBubble,
    recomputePins,
    refreshBubble,
    selectedPrd,
    selectPrd,
    selectFunction,
    selection,
    sendLink,
    sendMode
  ])

  const saveNote = useCallback(async () => {
    if (!bubble) return
    const text = noteDraft.trim()
    if (!text) {
      flash('先写点内容再保存')
      return
    }
    const existing = annotationsRef.current.find(
      (a) => a.id === bubble.existingId
    )
    const nextAnnotation: Annotation = {
      id: existing?.id || `ann-${Date.now()}`,
      anchor: bubble.selected.anchor,
      elementLabel: bubble.selected.label,
      step: existing?.step || '',
      trigger: existing?.trigger || '',
      precondition: existing?.precondition || '',
      feedback: existing?.feedback || '',
      jump: existing?.jump || '',
      exception: existing?.exception || '',
      note: text,
      updatedAt: new Date().toISOString()
    }
    const next = existing
      ? annotationsRef.current.map((a) =>
          a.id === existing.id ? nextAnnotation : a
        )
      : [...annotationsRef.current, nextAnnotation]
    annotationsRef.current = next
    setAnnotations(next)
    try {
      await saveText(
        featurePath(feature, 'annotations.json'),
        JSON.stringify(next, null, 2)
      )
      setBubble((prev) =>
        prev ? { ...prev, existingId: nextAnnotation.id } : prev
      )
      setEditingNote(false)
      flash('备注已保存')
      setTimeout(() => recomputePins(next), 30)
    } catch (err) {
      flash('保存失败：' + (err as Error).message)
    }
  }, [bubble, noteDraft, feature, flash, recomputePins])

  const deleteNote = useCallback(async () => {
    if (!bubble || !bubble.existingId) return
    const next = annotationsRef.current.filter(
      (a) => a.id !== bubble.existingId
    )
    annotationsRef.current = next
    setAnnotations(next)
    try {
      await saveText(
        featurePath(feature, 'annotations.json'),
        JSON.stringify(next, null, 2)
      )
      setBubble(null)
      flash('备注已删除')
      setTimeout(() => recomputePins(next), 30)
    } catch (err) {
      flash('删除失败：' + (err as Error).message)
    }
  }, [bubble, feature, flash, recomputePins])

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

  const handleIframeLoad = () => {
    setTimeout(() => {
      recomputePins()
      refreshBubble()
      sendMode()
      sendLink(focusNext.current)
      focusNext.current = false
    }, 120)
  }

  const mermaidSource = useMemo(() => {
    const lines = ['flowchart TD']
    for (const node of flow.nodes) {
      lines.push(`  ${node.id}["${node.name}"]`)
    }
    for (const edge of flow.edges) {
      lines.push(
        `  ${edge.from} -->${edge.label ? `|${edge.label}|` : ''} ${edge.to}`
      )
    }
    return lines.join('\n')
  }, [flow])

  const bubbleLayout = useMemo(() => {
    if (!bubble) return null
    const k = scale
    const width = 300
    const left = Math.max(
      10,
      Math.min(
        bubble.rect.left * k + (bubble.rect.width * k) / 2 - width / 2,
        DESIGN_WIDTH * k - width - 10
      )
    )
    const below = bubble.rect.top * k + bubble.rect.height * k + 10
    const fitsBelow = below + 210 < logicalHeight * k
    return {
      left,
      top: fitsBelow
        ? below
        : Math.max(10, bubble.rect.top * k - 10),
      placement: fitsBelow ? 'below' : 'above'
    }
  }, [bubble, scale, logicalHeight])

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
          <button className="close-review" onClick={closeReview}>
            {EMBED ? '关闭' : '去 Demo'}
          </button>
        </div>
      </header>

      <div className="body">
        <aside className="left">
          <div className="left-title">PRD 库</div>
          {catalog.length === 0 && (
            <div className="muted pad">还没有 PRD 目录</div>
          )}
          {catalog.map((category) => (
            <div key={category.id} className="group">
              <div className="group-title">{category.title}</div>
              {category.prds.map((prd) => {
                const active = selection?.prdId === prd.id
                return (
                  <div key={prd.id} className="prd-block">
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
                      <span className="chapter-text">{prd.title}</span>
                    </button>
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
              )}{' '}
              · 备注 {annotations.length}
            </div>
            <div className="left-hint">
              {mode === 'edit'
                ? '点左侧看原型，点 Demo 元素写备注'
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
            <div className="pin-layer">
              {pins.map((pin) => (
                <button
                  key={pin.id}
                  className="pin"
                  style={{ left: pin.x, top: pin.y }}
                  title={pin.label}
                  onClick={() => {
                    const ann = annotationsRef.current.find(
                      (a) => a.id === pin.id
                    )
                    if (!ann) return
                    openBubble({
                      anchor: ann.anchor,
                      tag: '',
                      label: ann.elementLabel,
                      text: ''
                    })
                  }}
                >
                  {pin.index}
                </button>
              ))}
            </div>
            {bubble && bubbleLayout && (
              <div
                className={`note-bubble ${bubbleLayout.placement}`}
                style={{ left: bubbleLayout.left, top: bubbleLayout.top }}
              >
                <div className="note-head">
                  <span className="note-target" title={bubble.selected.label}>
                    {bubble.selected.label}
                  </span>
                  <button
                    className="note-close"
                    aria-label="关闭备注"
                    onClick={() => setBubble(null)}
                  >
                    ×
                  </button>
                </div>
                {editingNote ? (
                  <>
                    <textarea
                      autoFocus
                      className="note-input"
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="写这个按钮 / 字段的交互说明…"
                    />
                    <div className="note-actions">
                      {bubble.existingId && (
                        <button className="note-delete" onClick={deleteNote}>
                          删除
                        </button>
                      )}
                      <button
                        className="note-cancel"
                        onClick={() => {
                          if (bubble.existingId) {
                            const saved = annotationsRef.current.find(
                              (a) => a.id === bubble.existingId
                            )
                            if (saved) setNoteDraft(noteOf(saved))
                            setEditingNote(false)
                          } else {
                            setBubble(null)
                          }
                        }}
                      >
                        取消
                      </button>
                      <button className="note-save" onClick={saveNote}>
                        保存
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="note-view">
                      {noteDraft || '还没有备注'}
                    </div>
                    <div className="note-actions">
                      <button className="note-delete" onClick={deleteNote}>
                        删除
                      </button>
                      <button
                        className="note-save"
                        onClick={() => setEditingNote(true)}
                      >
                        编辑
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </main>

        <aside className="right">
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
                      ) : (
                        <button
                          className={
                            picking ? 'link-chip picking' : 'link-chip'
                          }
                          onClick={startLinkPick}
                        >
                          {picking ? '点 Demo 元素…（取消）' : '关联当前页面'}
                        </button>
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
                <textarea
                  className="prd-editor"
                  value={
                    activeFunction && activeSection
                      ? activeSection.content
                      : fullPrd
                  }
                  onChange={(e) => onPrdChange(e.target.value)}
                  readOnly={mode !== 'edit'}
                  placeholder="这份 PRD 还没有内容"
                />
              </div>
            )}

            {rightTab === 'flow' && (
              <div className="pane">
                <div className="pane-head">
                  <span>流程步骤</span>
                  {activeFunction && (
                    <span className="muted mini">
                      {activeFunction.title} · {linkedFlowIds.length} 步
                    </span>
                  )}
                </div>
                <table className="table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>步骤</th>
                      <th>类型</th>
                    </tr>
                  </thead>
                  <tbody>
                    {flow.nodes.map((node, index) => {
                      const active = linkedFlowIds.includes(node.id)
                      const linked = nodeLinks.get(node.id)
                      return (
                        <tr
                          key={node.id}
                          className={[
                            active ? 'flow-row active' : 'flow-row',
                            linked ? 'clickable' : ''
                          ]
                            .filter(Boolean)
                            .join(' ')}
                          onClick={() => {
                            if (linked?.functionId) {
                              selectFunction(
                                linked.categoryId,
                                linked.prd,
                                linked.functionId
                              )
                            } else if (linked) {
                              selectPrd(linked.categoryId, linked.prd, true)
                            }
                          }}
                          title={
                            linked
                              ? `跳到「${linked.prd.title}」${
                                  linked.functionId
                                    ? '的功能点'
                                    : ''
                                }`
                              : '这个步骤还没有关联 PRD'
                          }
                        >
                          <td>{index + 1}</td>
                          <td>{node.name}</td>
                          <td>{node.type}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                <div className="flow-tip">
                  {activeFunction
                    ? `当前功能：${activeFunction.title}，高亮的是它经过的步骤`
                    : selectedPrd
                      ? `当前 PRD：${selectedPrd.title}，上面高亮的是它经过的步骤`
                      : '点左侧 PRD 后，这里会高亮对应步骤'}
                </div>
                <div className="flow-edges">
                  {flow.edges.map((edge, index) => (
                    <div key={index} className="edge">
                      {edge.from} → {edge.to}
                      {edge.label ? `（${edge.label}）` : ''}
                    </div>
                  ))}
                </div>
                <div className="pane-head">Mermaid</div>
                <pre className="code">{mermaidSource}</pre>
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
      {status && <div className="status">{status}</div>}
    </div>
  )
}
