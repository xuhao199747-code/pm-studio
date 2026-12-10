import { useEffect, useMemo, useState } from 'react'
import dagre from 'dagre'
import {
  Background,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { FlowZoomBar, kindLabel } from './FlowEditor'
import type { FlowDoc } from './pm'

const NODE_WIDTH = 190
const NODE_HEIGHT = 68
const LANE_GAP = 120
const MIN_ZOOM = 0.12
const MAX_ZOOM = 1.6

interface OverviewNodeData extends Record<string, unknown> {
  label: string
  kind?: string
  flowId: string
  flowTitle?: string
  stepCount?: number
  subflow?: string
  isLane?: boolean
  dimmed?: boolean
}

type OverviewNode = Node<OverviewNodeData, 'overviewNode' | 'laneLabel'>

function buildOverview(flows: FlowDoc[], activeFlowId: string) {
  const nodes: OverviewNode[] = []
  const edges: Edge[] = []
  const nodeKey = (flowId: string, nodeId: string) => `${flowId}::${nodeId}`
  let cursorY = 0
  let previousFeature = ''

  for (const flow of flows) {
    if (!flow.nodes.length) continue
    const graph = new dagre.graphlib.Graph()
    graph.setDefaultEdgeLabel(() => ({}))
    graph.setGraph({ rankdir: 'TB', nodesep: 42, ranksep: 70 })
    for (const node of flow.nodes) {
      graph.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT })
    }
    for (const edge of flow.edges) {
      graph.setEdge(edge.from, edge.to)
    }
    dagre.layout(graph)

    const laid = flow.nodes.map((node) => {
      const point = graph.node(node.id)
      return {
        node,
        x: (point?.x || NODE_WIDTH / 2) - NODE_WIDTH / 2,
        y: (point?.y || NODE_HEIGHT / 2) - NODE_HEIGHT / 2
      }
    })
    const minX = Math.min(...laid.map((item) => item.x))
    const minY = Math.min(...laid.map((item) => item.y))
    const maxY = Math.max(...laid.map((item) => item.y))
    const dimmed = Boolean(activeFlowId) && activeFlowId !== flow.id

    nodes.push({
      id: `lane-${flow.id}`,
      type: 'laneLabel',
      position: { x: 30, y: cursorY - 52 },
      draggable: false,
      selectable: false,
      connectable: false,
      data: {
        label: flow.title,
        flowId: flow.id,
        flowTitle: flow.title,
        stepCount: flow.nodes.length,
        isLane: true,
        dimmed
      }
    })

    for (const item of laid) {
      nodes.push({
        id: nodeKey(flow.id, item.node.id),
        type: 'overviewNode',
        position: {
          x: item.x - minX + 30,
          y: cursorY + item.y - minY
        },
        draggable: false,
        data: {
          label: item.node.name,
          kind: item.node.type,
          flowId: flow.id,
          subflow: item.node.subflow,
          dimmed
        }
      })
    }

    for (const edge of flow.edges) {
      edges.push({
        id: `${flow.id}-${edge.from}-${edge.to}`,
        source: nodeKey(flow.id, edge.from),
        target: nodeKey(flow.id, edge.to),
        label: edge.label,
        markerEnd: { type: MarkerType.ArrowClosed },
        style: { stroke: dimmed ? '#3a3a3a' : '#5a5a5a' },
        labelStyle: { fill: '#9d9d9d', fontSize: 10 }
      })
    }

    const feature = flow.feature || ''
    const groupGap =
      previousFeature && feature !== previousFeature ? 40 : 0
    cursorY += groupGap + maxY - minY + NODE_HEIGHT + LANE_GAP
    previousFeature = feature
  }

  return { nodes, edges }
}

function OverviewView({
  flows,
  activeFlowId,
  onOpenFlow
}: {
  flows: FlowDoc[]
  activeFlowId: string
  onOpenFlow: (flowId: string, nodeId?: string) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const { nodes, edges } = useMemo(
    () => buildOverview(flows, activeFlowId),
    [activeFlowId, flows]
  )
  const { fitView } = useReactFlow()

  const nodeTypes = useMemo(
    () => ({
      overviewNode: ({ data }: NodeProps<OverviewNode>) => (
        <div
          className={
            data.dimmed ? 'flow-node overview dimmed' : 'flow-node overview'
          }
        >
          <Handle
            type="target"
            position={Position.Top}
            className="flow-handle-ghost"
          />
          <div className="flow-node-label">{data.label}</div>
          <span className="flow-node-kind">
            {kindLabel(String(data.kind || 'action'))}
          </span>
          {data.subflow && (
            <span className="flow-node-subflow">→ {data.subflow}</span>
          )}
          <Handle
            type="source"
            position={Position.Bottom}
            className="flow-handle-ghost"
          />
        </div>
      ),
      laneLabel: ({ data }: NodeProps<OverviewNode>) => (
        <button
          type="button"
          className={data.dimmed ? 'flow-lane dimmed' : 'flow-lane'}
          onClick={() => onOpenFlow(data.flowId)}
        >
          <span className="flow-lane-title">{data.label}</span>
          <span className="flow-lane-count">{data.stepCount} 步</span>
        </button>
      )
    }),
    [onOpenFlow]
  )

  useEffect(() => {
    window.setTimeout(() => void fitView({ padding: 0.12, maxZoom: 1.1 }), 60)
  }, [expanded, fitView, nodes.length])

  useEffect(() => {
    if (!expanded) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [expanded])

  return (
    <div
      className={
        expanded ? 'flow-editor flow-overview expanded' : 'flow-editor flow-overview'
      }
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodeClick={(_, node) => {
          const rawId = node.id.includes('::')
            ? node.id.split('::')[1]
            : undefined
          onOpenFlow(
            (node.data.subflow as string) || (node.data.flowId as string),
            rawId
          )
        }}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        panOnDrag
        panOnScroll
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={18} size={1} />
      </ReactFlow>
      <FlowZoomBar
        min={MIN_ZOOM}
        max={MAX_ZOOM}
        expanded={expanded}
        onToggleExpanded={() => setExpanded((value) => !value)}
      />
    </div>
  )
}

export default function FlowOverview(props: {
  flows: FlowDoc[]
  activeFlowId: string
  onOpenFlow: (flowId: string, nodeId?: string) => void
}) {
  return (
    <ReactFlowProvider>
      <OverviewView {...props} />
    </ReactFlowProvider>
  )
}
