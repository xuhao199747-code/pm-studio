import { useEffect, useMemo, useState } from 'react'
import dagre from 'dagre'
import {
  Background,
  Controls,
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
import { kindLabel } from './FlowEditor'
import type { FlowDoc } from './pm'

const NODE_WIDTH = 190
const NODE_HEIGHT = 68
const LANE_GAP = 120

interface OverviewNodeData extends Record<string, unknown> {
  label: string
  kind?: string
  flowId: string
  flowTitle?: string
  stepCount?: number
  isLane?: boolean
  dimmed?: boolean
}

type OverviewNode = Node<OverviewNodeData, 'overviewNode' | 'laneLabel'>

function buildOverview(flows: FlowDoc[], activeFlowId: string) {
  const nodes: OverviewNode[] = []
  const edges: Edge[] = []
  const lanes: { flowId: string; first?: string; last?: string }[] = []
  let cursorY = 0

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
    const key = (id: string) => `${flow.id}::${id}`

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
        id: key(item.node.id),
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
          dimmed
        }
      })
    }

    for (const edge of flow.edges) {
      edges.push({
        id: `${flow.id}-${edge.from}-${edge.to}`,
        source: key(edge.from),
        target: key(edge.to),
        label: edge.label,
        markerEnd: { type: MarkerType.ArrowClosed },
        style: { stroke: dimmed ? '#333a47' : '#596273' },
        labelStyle: { fill: '#8a94a6', fontSize: 10 }
      })
    }

    const sorted = [...laid].sort((a, b) => a.y - b.y)
    lanes.push({
      flowId: flow.id,
      first: sorted[0] ? key(sorted[0].node.id) : undefined,
      last: sorted.length
        ? key(sorted[sorted.length - 1].node.id)
        : undefined
    })
    cursorY += maxY - minY + NODE_HEIGHT + LANE_GAP
  }

  for (let index = 1; index < lanes.length; index += 1) {
    const from = lanes[index - 1].last
    const to = lanes[index].first
    if (!from || !to) continue
    edges.push({
      id: `link-${lanes[index - 1].flowId}-${lanes[index].flowId}`,
      source: from,
      target: to,
      type: 'smoothstep',
      label: '下一段',
      markerEnd: { type: MarkerType.ArrowClosed },
      style: { stroke: '#4a5364', strokeDasharray: '5 5' },
      labelStyle: { fill: '#7f8999', fontSize: 10 }
    })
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
          <span className="flow-lane-id">{data.flowId}</span>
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
      <div className="flow-toolbar">
        <span className="flow-toolbar-tip">
          全部流程 · 点节点进入对应流程编辑
        </span>
        <button
          className="flow-tool"
          onClick={() => void fitView({ padding: 0.12, maxZoom: 1.1 })}
        >
          适应
        </button>
        <button
          className="flow-tool"
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? '退出全屏' : '全屏'}
        </button>
      </div>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodeClick={(_, node) => {
          const rawId = node.id.includes('::')
            ? node.id.split('::')[1]
            : undefined
          onOpenFlow(node.data.flowId as string, rawId)
        }}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        panOnDrag
        panOnScroll
        minZoom={0.12}
        maxZoom={1.6}
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={18} size={1} />
        <Controls showInteractive={false} />
      </ReactFlow>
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
