import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dagre from 'dagre'
import {
  Background,
  BaseEdge,
  ConnectionMode,
  EdgeLabelRenderer,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  ReactFlowProvider,
  addEdge,
  getBezierPath,
  useEdgesState,
  useNodesState,
  useReactFlow,
  useViewport,
  type Connection,
  type Edge,
  type EdgeProps,
  type FinalConnectionState,
  type Node,
  type NodeProps,
  type OnConnectEnd,
  type OnReconnect
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import type { FlowDoc, FlowEdge, FlowNode } from './pm'

interface FlowNodeData extends Record<string, unknown> {
  label: string
  kind: string
  editable: boolean
  highlight?: boolean
  focused?: boolean
  onLabelChange: (id: string, value: string) => void
  onKindChange: (id: string, value: string) => void
  onDelete?: (id: string) => void
}

type FlowNodeType = Node<FlowNodeData, 'flowNode'>

interface FlowEdgeData extends Record<string, unknown> {
  label?: string
  editable: boolean
  highlight?: boolean
  onLabelChange: (id: string, value: string) => void
}

type FlowEdgeType = Edge<FlowEdgeData, 'flowEdge'>

const NODE_WIDTH = 190
const NODE_HEIGHT = 68
const MIN_ZOOM = 0.15
const MAX_ZOOM = 2

const NODE_KINDS = [
  ['page', '页面'],
  ['action', '操作'],
  ['rule', '规则'],
  ['system', '系统'],
  ['feedback', '反馈'],
  ['decision', '判断']
] as const

const HANDLES = [
  { id: 'top', position: Position.Top },
  { id: 'right', position: Position.Right },
  { id: 'bottom', position: Position.Bottom },
  { id: 'left', position: Position.Left }
] as const

function layout(
  nodes: FlowNodeType[],
  edges: FlowEdgeType[]
): FlowNodeType[] {
  if (nodes.length === 0) return nodes
  const graph = new dagre.graphlib.Graph()
  graph.setDefaultEdgeLabel(() => ({}))
  graph.setGraph({ rankdir: 'TB', nodesep: 42, ranksep: 70 })
  for (const node of nodes) {
    graph.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT })
  }
  for (const edge of edges) {
    graph.setEdge(edge.source, edge.target)
  }
  dagre.layout(graph)
  return nodes.map((node) => {
    const point = graph.node(node.id)
    return {
      ...node,
      position: {
        x: Math.round((point?.x || 0) - NODE_WIDTH / 2),
        y: Math.round((point?.y || 0) - NODE_HEIGHT / 2)
      }
    }
  })
}

export function kindLabel(kind: string) {
  return NODE_KINDS.find(([value]) => value === kind)?.[1] || kind
}

function connectedChain(edges: FlowEdgeType[], start: string) {
  const adjacency = new Map<string, Set<string>>()
  const link = (from: string, to: string) => {
    if (!adjacency.has(from)) adjacency.set(from, new Set())
    adjacency.get(from)?.add(to)
  }
  for (const edge of edges) {
    link(edge.source, edge.target)
    link(edge.target, edge.source)
  }
  const seen = new Set([start])
  const queue = [start]
  while (queue.length) {
    const current = queue.shift() as string
    for (const next of adjacency.get(current) || []) {
      if (seen.has(next)) continue
      seen.add(next)
      queue.push(next)
    }
  }
  return Array.from(seen)
}

export function FlowZoomBar({
  min = MIN_ZOOM,
  max = MAX_ZOOM,
  expanded,
  onToggleExpanded
}: {
  min?: number
  max?: number
  expanded: boolean
  onToggleExpanded: () => void
}) {
  const { zoomIn, zoomOut, zoomTo } = useReactFlow()
  const { zoom } = useViewport()
  const percent = Math.round(zoom * 100)

  return (
    <div
      className="flow-zoom-bar"
      onPointerDown={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        className="flow-zoom-btn"
        onClick={() => void zoomOut({ duration: 120 })}
        aria-label="缩小"
        title="缩小"
      >
        −
      </button>
      <div className="flow-zoom-slider">
        <input
          type="range"
          min={Math.round(min * 100)}
          max={Math.round(max * 100)}
          step={1}
          value={percent}
          onChange={(event) =>
            void zoomTo(Number(event.target.value) / 100)
          }
          aria-label="缩放比例"
          title="按住左右拖动缩放"
        />
        <span className="flow-zoom-value">{percent}%</span>
      </div>
      <button
        type="button"
        className="flow-zoom-btn"
        onClick={() => void zoomIn({ duration: 120 })}
        aria-label="放大"
        title="放大"
      >
        +
      </button>
      <button
        type="button"
        className="flow-zoom-btn flow-zoom-expand"
        onClick={onToggleExpanded}
        aria-label={expanded ? '退出全屏' : '全屏'}
        title={expanded ? '退出全屏' : '全屏'}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          {expanded ? (
            <path d="M6 2v4H2M10 2v4h4M14 10h-4v4M6 14v-4H2" />
          ) : (
            <path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" />
          )}
        </svg>
      </button>
    </div>
  )
}

function FlowNodeView({ id, data, selected }: NodeProps<FlowNodeType>) {
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    if (!data.editable) setEditing(false)
  }, [data.editable])

  return (
    <div
      className={[
        'flow-node',
        selected ? 'selected' : '',
        data.highlight ? 'highlight' : '',
        data.focused ? 'focused' : ''
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {data.editable && selected && (
        <button
          type="button"
          className="nodrag nopan flow-node-delete"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation()
            data.onDelete?.(id)
          }}
          aria-label="删除步骤"
          title="删除步骤"
        >
          −
        </button>
      )}
      {HANDLES.map((handle) => (
        <Handle
          key={handle.id}
          id={handle.id}
          type="source"
          position={handle.position}
          isConnectable={Boolean(data.editable)}
          className={`flow-handle flow-handle-${handle.id}${
            data.editable ? '' : ' flow-handle-readonly'
          }`}
        />
      ))}
      {editing ? (
        <input
          className="nodrag nopan flow-node-input"
          value={data.label}
          autoFocus
          onChange={(event) => data.onLabelChange(id, event.target.value)}
          onBlur={() => setEditing(false)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur()
            if (event.key === 'Escape') setEditing(false)
          }}
          aria-label="步骤名称"
        />
      ) : (
        <div
          className={
            data.editable ? 'flow-node-label editable' : 'flow-node-label'
          }
          title={data.editable ? '双击改文字' : undefined}
          onDoubleClick={() => {
            if (data.editable) setEditing(true)
          }}
        >
          {data.label}
        </div>
      )}
      {data.editable ? (
        <select
          className="nodrag nopan flow-node-kind-select"
          value={data.kind}
          onChange={(event) => data.onKindChange(id, event.target.value)}
          onPointerDown={(event) => event.stopPropagation()}
          aria-label="步骤类型"
        >
          {!NODE_KINDS.some(([value]) => value === data.kind) && (
            <option value={data.kind}>{data.kind}</option>
          )}
          {NODE_KINDS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      ) : (
        <span className="flow-node-kind">{kindLabel(data.kind)}</span>
      )}
    </div>
  )
}

function FlowEdgeView({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  data,
  selected
}: EdgeProps<FlowEdgeType>) {
  const [editing, setEditing] = useState(false)
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition
  })
  const label = String(data?.label || '')

  useEffect(() => {
    if (!data?.editable) setEditing(false)
  }, [data?.editable])

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        interactionWidth={22}
        className={[
          'flow-edge',
          selected ? 'selected' : '',
          data?.highlight ? 'highlight' : ''
        ]
          .filter(Boolean)
          .join(' ')}
      />
      {(label || editing) && (
        <EdgeLabelRenderer>
          <div
            className="flow-edge-label"
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`
            }}
          >
            {editing ? (
              <input
                className="nodrag nopan flow-edge-input"
                value={label}
                autoFocus
                onChange={(event) =>
                  data?.onLabelChange(id, event.target.value)
                }
                onBlur={() => setEditing(false)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.currentTarget.blur()
                  if (event.key === 'Escape') setEditing(false)
                }}
                aria-label="连线文字"
              />
            ) : (
              <span
                title={data?.editable ? '双击改连线文字' : undefined}
                onDoubleClick={() => {
                  if (data?.editable) setEditing(true)
                }}
              >
                {label}
              </span>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  )
}

function InnerFlowEditor({
  flow,
  editable,
  highlightIds,
  focusedId,
  onNodeClick,
  onPaneClick,
  onChange
}: {
  flow: FlowDoc
  editable: boolean
  highlightIds?: string[]
  focusedId?: string
  onNodeClick?: (id: string, chainIds: string[]) => void
  onPaneClick?: () => void
  onChange: (flow: FlowDoc) => void
}) {
  const flowRef = useRef(flow)
  flowRef.current = flow
  const [nodes, setNodes, onNodesChange] = useNodesState<FlowNodeType>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState<FlowEdgeType>([])
  const [expanded, setExpanded] = useState(false)
  const { fitView, getNodes, getEdges, screenToFlowPosition } = useReactFlow()

  const emit = useCallback(
    (nextNodes: FlowNodeType[], nextEdges: FlowEdgeType[]) => {
      const current = flowRef.current
      onChange({
        ...current,
        nodes: nextNodes.map((node) => ({
          id: node.id,
          name: String(node.data?.label ?? ''),
          type: String(node.data?.kind ?? 'action'),
          anchors: current.nodes.find((item) => item.id === node.id)?.anchors,
          position: {
            x: Math.round(node.position.x),
            y: Math.round(node.position.y)
          }
        })),
        edges: nextEdges.map((edge) => ({
          from: edge.source,
          to: edge.target,
          label:
            typeof edge.label === 'string' ? edge.label : edge.data?.label,
          sourceHandle: edge.sourceHandle || undefined,
          targetHandle: edge.targetHandle || undefined
        }))
      })
    },
    [onChange]
  )

  useEffect(() => {
    const rfNodes: FlowNodeType[] = flow.nodes.map((node, index) => ({
      id: node.id,
      type: 'flowNode',
      position: node.position || { x: 80, y: 80 + index * 96 },
      data: {
        label: node.name,
        kind: node.type || 'action',
        editable,
        onLabelChange: () => undefined,
        onKindChange: () => undefined
      }
    }))
    const rfEdges: FlowEdgeType[] = flow.edges.map(
      (edge: FlowEdge, index) => ({
        id: `${edge.from}-${edge.to}-${index}`,
        type: 'flowEdge',
        source: edge.from,
        target: edge.to,
        sourceHandle: edge.sourceHandle || 'bottom',
        targetHandle: edge.targetHandle || 'top',
        label: edge.label,
        data: {
          label: edge.label,
          editable,
          onLabelChange: () => undefined
        },
        markerEnd: { type: MarkerType.ArrowClosed }
      })
    )
    const hasPositions = flow.nodes.some(
      (node) =>
        typeof node.position?.x === 'number' &&
        typeof node.position?.y === 'number'
    )
    setNodes(hasPositions ? rfNodes : layout(rfNodes, rfEdges))
    setEdges(rfEdges)
    window.setTimeout(() => void fitView({ padding: 0.18, maxZoom: 1.25 }), 40)
    // Rebuild only when switching flows; edits stay local until onChange.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flow.id, fitView])

  useEffect(() => {
    if (!editable) return
    setNodes((current) =>
      current.map((node) => ({
        ...node,
        data: { ...node.data, editable: true }
      }))
    )
  }, [editable, setNodes])

  useEffect(() => {
    if (!expanded) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(false)
    }
    window.addEventListener('keydown', onKey)
    window.setTimeout(() => void fitView({ padding: 0.14, maxZoom: 1.3 }), 80)
    return () => window.removeEventListener('keydown', onKey)
  }, [expanded, fitView])

  const updateLabel = useCallback(
    (id: string, value: string) => {
      const next = nodes.map((node) =>
        node.id === id
          ? { ...node, data: { ...node.data, label: value } }
          : node
      )
      setNodes(next)
      emit(next, edges)
    },
    [edges, emit, nodes, setNodes]
  )

  const updateKind = useCallback(
    (id: string, value: string) => {
      const next = nodes.map((node) =>
        node.id === id
          ? { ...node, data: { ...node.data, kind: value } }
          : node
      )
      setNodes(next)
      emit(next, edges)
    },
    [edges, emit, nodes, setNodes]
  )

  const updateEdgeLabel = useCallback(
    (id: string, value: string) => {
      const next = edges.map((edge) =>
        edge.id === id
          ? {
              ...edge,
              label: value,
              data: { ...edge.data, label: value }
            }
          : edge
      ) as FlowEdgeType[]
      setEdges(next)
      emit(nodes, next)
    },
    [edges, emit, nodes, setEdges]
  )

  const removeNode = useCallback(
    (id: string) => {
      if (!editable) return
      const nextNodes = nodes.filter((node) => node.id !== id)
      const nextEdges = edges.filter(
        (edge) => edge.source !== id && edge.target !== id
      )
      setNodes(nextNodes)
      setEdges(nextEdges)
      emit(nextNodes, nextEdges)
    },
    [editable, edges, emit, nodes, setEdges, setNodes]
  )

  const nodeTypes = useMemo(
    () => ({
      flowNode: (props: NodeProps<FlowNodeType>) => (
        <FlowNodeView {...props} />
      )
    }),
    []
  )

  const edgeTypes = useMemo(
    () => ({
      flowEdge: (props: EdgeProps<FlowEdgeType>) => <FlowEdgeView {...props} />
    }),
    []
  )

  const renderedNodes = useMemo(
    () =>
      nodes.map((node) => ({
        ...node,
        data: {
          ...node.data,
          editable,
          highlight: Boolean(highlightIds?.includes(node.id)),
          focused: node.id === focusedId,
          onLabelChange: updateLabel,
          onKindChange: updateKind,
          onDelete: removeNode
        }
      })),
    [
      editable,
      focusedId,
      highlightIds,
      nodes,
      removeNode,
      updateKind,
      updateLabel
    ]
  )

  const renderedEdges = useMemo(
    () => {
      const highlighted = new Set(highlightIds || [])
      return edges.map((edge) => ({
        ...edge,
        data: {
          ...edge.data,
          editable,
          highlight: Boolean(
            highlighted.has(edge.source) && highlighted.has(edge.target)
          ),
          onLabelChange: updateEdgeLabel
        }
      }))
    },
    [editable, edges, highlightIds, updateEdgeLabel]
  )

  const onConnect = useCallback(
    (connection: Connection) => {
      if (!editable) return
      const next = addEdge(
        {
          ...connection,
          id: `${connection.source}-${connection.target}-${Date.now()}`,
          type: 'flowEdge',
          data: {
            label: '',
            editable: true,
            onLabelChange: updateEdgeLabel
          },
          markerEnd: { type: MarkerType.ArrowClosed }
        },
        edges
      ) as FlowEdgeType[]
      setEdges(next)
      emit(nodes, next)
    },
    [editable, edges, emit, nodes, setEdges, updateEdgeLabel]
  )

  const onConnectEnd: OnConnectEnd = useCallback(
    (event: MouseEvent | TouchEvent, state: FinalConnectionState) => {
      if (!editable) return
      if (!('fromNode' in state) || !state.fromNode) return
      if (state.isValid) return
      if ('toNode' in state && state.toNode) return

      const source = nodes.find((node) => node.id === state.fromNode?.id)
      if (!source) return

      const point =
        'changedTouches' in event
          ? event.changedTouches[0]
          : (event as MouseEvent)
      if (!point) return
      const position = screenToFlowPosition({
        x: point.clientX,
        y: point.clientY
      })
      const sourceCenter = {
        x: source.position.x + NODE_WIDTH / 2,
        y: source.position.y + NODE_HEIGHT / 2
      }
      const distance = Math.hypot(
        position.x - sourceCenter.x,
        position.y - sourceCenter.y
      )
      if (distance < 60) return

      const id = `n${Date.now().toString(36)}`
      const sourceHandle =
        ('fromHandle' in state ? state.fromHandle?.id : undefined) || 'bottom'
      const targetHandle =
        ({ top: 'bottom', bottom: 'top', left: 'right', right: 'left' } as
          Record<string, string>)[sourceHandle] || 'top'
      const nextNode: FlowNodeType = {
        id,
        type: 'flowNode',
        selected: true,
        position: {
          x: Math.round(position.x - NODE_WIDTH / 2),
          y: Math.round(position.y - NODE_HEIGHT / 2)
        },
        data: {
          label: '新步骤',
          kind: 'action',
          editable: true,
          onLabelChange: updateLabel,
          onKindChange: updateKind
        }
      }
      const nextNodes = [
        ...nodes.map((node) => ({ ...node, selected: false })),
        nextNode
      ]
      const nextEdge: FlowEdgeType = {
        id: `${source.id}-${id}-${Date.now()}`,
        type: 'flowEdge',
        source: source.id,
        target: id,
        sourceHandle,
        targetHandle,
        label: '',
        data: {
          label: '',
          editable: true,
          onLabelChange: updateEdgeLabel
        },
        markerEnd: { type: MarkerType.ArrowClosed }
      }
      const nextEdges = [...edges, nextEdge]
      setNodes(nextNodes)
      setEdges(nextEdges)
      emit(nextNodes, nextEdges)
    },
    [
      editable,
      edges,
      emit,
      nodes,
      screenToFlowPosition,
      setEdges,
      setNodes,
      updateEdgeLabel,
      updateKind,
      updateLabel
    ]
  )

  const onReconnect: OnReconnect<FlowEdgeType> = useCallback(
    (oldEdge, connection) => {
      if (!editable) return
      const next = edges.map((edge) =>
        edge.id === oldEdge.id
          ? {
              ...edge,
              id: `${connection.source}-${connection.target}-${Date.now()}`,
              source: connection.source,
              target: connection.target,
              sourceHandle: connection.sourceHandle,
              targetHandle: connection.targetHandle
            }
          : edge
      ) as FlowEdgeType[]
      setEdges(next)
      emit(nodes, next)
    },
    [editable, edges, emit, nodes, setEdges]
  )

  return (
    <div className={expanded ? 'flow-editor expanded' : 'flow-editor'}>
      <ReactFlow
        nodes={renderedNodes}
        edges={renderedEdges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodesDelete={(deleted) => {
          const ids = new Set(deleted.map((node) => node.id))
          const nextNodes = nodes.filter((node) => !ids.has(node.id))
          const nextEdges = edges.filter(
            (edge) => !ids.has(edge.source) && !ids.has(edge.target)
          )
          setNodes(nextNodes)
          setEdges(nextEdges)
          emit(nextNodes, nextEdges)
        }}
        onEdgesDelete={(deleted) => {
          const ids = new Set(deleted.map((edge) => edge.id))
          const nextEdges = edges.filter((edge) => !ids.has(edge.id))
          setEdges(nextEdges)
          emit(nodes, nextEdges)
        }}
        onConnect={onConnect}
        onConnectEnd={onConnectEnd}
        onReconnect={onReconnect}
        onNodeClick={(_, node) => {
          onNodeClick?.(node.id, connectedChain(edges, node.id))
        }}
        onPaneClick={() => onPaneClick?.()}
        onNodeDragStop={() => {
          const next = getNodes() as FlowNodeType[]
          setNodes(next)
          emit(next, getEdges() as FlowEdgeType[])
        }}
        fitView
        fitViewOptions={{ padding: 0.18, maxZoom: 1.25 }}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        proOptions={{ hideAttribution: true }}
        nodesDraggable={editable}
        nodesConnectable={editable}
        edgesReconnectable={editable}
        elementsSelectable
        connectionMode={ConnectionMode.Loose}
        connectionRadius={26}
        panOnDrag
        panOnScroll
        selectionKeyCode={['Meta', 'Control']}
        multiSelectionKeyCode={['Meta', 'Control']}
        deleteKeyCode={editable ? ['Backspace', 'Delete'] : null}
      >
        <Background gap={18} size={1} />
      </ReactFlow>
      <FlowZoomBar
        expanded={expanded}
        onToggleExpanded={() => setExpanded((value) => !value)}
      />
    </div>
  )
}

export default function FlowEditor(props: {
  flow: FlowDoc
  editable: boolean
  highlightIds?: string[]
  focusedId?: string
  onNodeClick?: (id: string, chainIds: string[]) => void
  onPaneClick?: () => void
  onChange: (flow: FlowDoc) => void
}) {
  return (
    <ReactFlowProvider>
      <InnerFlowEditor {...props} />
    </ReactFlowProvider>
  )
}
