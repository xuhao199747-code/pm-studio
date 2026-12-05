import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import {
  type Annotation,
  type Chapter,
  type FieldDef,
  type Flow,
  type SelectedElement,
  parseChapters,
  readText,
  replaceChapter,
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

export default function App() {
  const [feature] = useState<string>(() => {
    const fromUrl = PARAMS.get('feature')
    return fromUrl || localStorage.getItem('pm.feature') || DEFAULT_FEATURE
  })
  const [featureName, setFeatureName] = useState('')
  const [featureDescription, setFeatureDescription] = useState('')

  const [fullPrd, setFullPrd] = useState('')
  const [flow, setFlow] = useState<Flow>({ nodes: [], edges: [] })
  const [fields, setFields] = useState<FieldDef[]>([])
  const [changes, setChanges] = useState('')
  const [annotations, setAnnotations] = useState<Annotation[]>([])
  const [chapterId, setChapterId] = useState<string>('')
  const [rightTab, setRightTab] = useState<RightTab>('prd')
  const [bubble, setBubble] = useState<Bubble | null>(null)
  const [noteDraft, setNoteDraft] = useState('')
  const [editingNote, setEditingNote] = useState(false)
  const [status, setStatus] = useState('')
  const [pins, setPins] = useState<Pin[]>([])
  const [scale, setScale] = useState(1)
  const [logicalHeight, setLogicalHeight] = useState(900)
  const [zoomMode, setZoomMode] = useState<'fit' | '100'>('fit')
  const [mode, setMode] = useState<WorkMode>('edit')
  const [target, setTarget] = useState(
    URL_TARGET || 'http://127.0.0.1:5179'
  )

  const iframeRef = useRef<HTMLIFrameElement>(null)
  const canvasRef = useRef<HTMLDivElement>(null)
  const annotationsRef = useRef<Annotation[]>([])
  const scaleRef = useRef(1)
  const prdTimer = useRef<number | undefined>(undefined)
  const statusTimer = useRef<number | undefined>(undefined)

  const chapters = useMemo(() => parseChapters(fullPrd), [fullPrd])
  const currentChapter =
    chapters.find((c) => c.id === chapterId) || chapters[0] || null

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
          setTarget(cfg.target)
        }
      })
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    localStorage.setItem('pm.feature', feature)
    const url = new URL(window.location.href)
    url.searchParams.set('feature', feature)
    window.history.replaceState(null, '', url.toString())

    let cancelled = false
    Promise.all([
      readText(featurePath(feature, 'feature.json')).catch(() => '{}'),
      readText(featurePath(feature, 'prd.md')).catch(() => ''),
      readText(featurePath(feature, 'flow.json')).catch(() => ''),
      readText(featurePath(feature, 'fields.json')).catch(() => ''),
      readText(featurePath(feature, 'changes.md')).catch(() => ''),
      readText(featurePath(feature, 'annotations.json')).catch(() => '[]')
    ]).then(([metaRaw, prd, flowRaw, fieldsRaw, changesRaw, annRaw]) => {
      if (cancelled) return
      const meta = parseJson<{ name?: string; description?: string }>(
        metaRaw,
        {}
      )
      setFeatureName(meta.name || feature)
      setFeatureDescription(meta.description || '')
      setFullPrd(prd)
      setFlow(parseJson<Flow>(flowRaw, { nodes: [], edges: [] }))
      setFields(parseJson<FieldDef[]>(fieldsRaw, []))
      setChanges(changesRaw)
      const anns = parseJson<Annotation[]>(annRaw, [])
      annotationsRef.current = anns
      setAnnotations(anns)
      const parsed = parseChapters(prd)
      setChapterId(parsed[0]?.id || '')
      setPins([])
      setTimeout(() => recomputePins(anns), 120)
    })
    return () => {
      cancelled = true
    }
  }, [feature])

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

  useEffect(() => {
    if (mode !== 'edit') setBubble(null)
    sendMode()
  }, [mode, sendMode])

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
        openBubble(data.payload as SelectedElement)
      }
      if (data.type === 'pm:ready') {
        sendMode()
      }
      if (data.type === 'pm:viewport') {
        recomputePins()
        refreshBubble()
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [openBubble, recomputePins, refreshBubble, sendMode])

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
      if (!currentChapter) return
      const next = replaceChapter(fullPrd, currentChapter, value)
      setFullPrd(next)
      window.clearTimeout(prdTimer.current)
      prdTimer.current = window.setTimeout(async () => {
        try {
          await saveText(featurePath(feature, 'prd.md'), next)
          flash('PRD 已保存')
        } catch (err) {
          flash('PRD 保存失败：' + (err as Error).message)
        }
      }, 500)
    },
    [mode, fullPrd, currentChapter, feature, flash]
  )

  const handleIframeLoad = () => {
    setTimeout(() => {
      recomputePins()
      sendMode()
    }, 120)
  }

  const groupedChapters = useMemo(() => {
    const groups: { category: string; chapters: Chapter[] }[] = []
    for (const chapter of chapters) {
      const last = groups[groups.length - 1]
      if (last && last.category === chapter.category) last.chapters.push(chapter)
      else groups.push({ category: chapter.category, chapters: [chapter] })
    }
    return groups
  }, [chapters])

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
    window.location.href = target
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">PRD 工作台</div>
        <div
          className="review-title"
          title={featureDescription || `${featureName}（${feature}）`}
        >
          <span className="review-name">{featureName || feature}</span>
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
          <div className="left-title">本次需求章节</div>
          {groupedChapters.length === 0 && (
            <div className="muted pad">PRD 里还没有章节</div>
          )}
          {groupedChapters.map((group) => (
            <div key={group.category || 'flat'} className="group">
              {group.category && (
                <div className="group-title">{group.category}</div>
              )}
              {group.chapters.map((chapter) => (
                <button
                  key={chapter.id}
                  className={
                    currentChapter?.id === chapter.id
                      ? 'chapter active'
                      : 'chapter'
                  }
                  onClick={() => {
                    setChapterId(chapter.id)
                    setRightTab('prd')
                  }}
                >
                  {chapter.title}
                </button>
              ))}
            </div>
          ))}
          <div className="left-foot">
            <div className="muted">标注 {annotations.length} 条</div>
            <div className="left-hint">
              {mode === 'edit'
                ? '编辑中：可改 MD，点 Demo 元素可写备注'
                : '评审中：内容只读，Demo 可正常点击'}
            </div>
          </div>
        </aside>

        <main className="canvas-scroll" ref={canvasRef}>
          <div
            className="stage"
            style={{ width: DESIGN_WIDTH * scale, height: logicalHeight * scale }}
          >
            <iframe
              key={target}
              ref={iframeRef}
              title="Demo"
              src={iframeSrc(target)}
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
                <div className="pane-head">
                  {currentChapter
                    ? `${currentChapter.category ? currentChapter.category + ' / ' : ''}${currentChapter.title}`
                    : 'PRD'}
                  <span className="muted mini">
                    {mode === 'edit' ? '编辑中 · 停手 500ms 自动保存' : '评审中 · 只读'}
                  </span>
                </div>
                <textarea
                  className="prd-editor"
                  value={currentChapter?.content ?? ''}
                  onChange={(e) => onPrdChange(e.target.value)}
                  readOnly={mode !== 'edit'}
                  placeholder="这个章节还没有内容"
                />
              </div>
            )}

            {rightTab === 'flow' && (
              <div className="pane">
                <div className="pane-head">流程步骤</div>
                <table className="table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>步骤</th>
                      <th>类型</th>
                    </tr>
                  </thead>
                  <tbody>
                    {flow.nodes.map((node, index) => (
                      <tr key={node.id}>
                        <td>{index + 1}</td>
                        <td>{node.name}</td>
                        <td>{node.type}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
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
