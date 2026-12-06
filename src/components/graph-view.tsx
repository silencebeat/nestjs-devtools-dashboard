"use client";

import { useMemo, useState } from "react";
import { Background, Controls, Handle, MiniMap, Position, ReactFlow, type NodeProps } from "@xyflow/react";
import "@xyflow/react/dist/style.css";

type FlowNode = { id: string; position: { x: number; y: number }; data: { label: string; meta: string; kind: string }; type?: string };
type FlowEdge = { id: string; source: string; target: string };

function ModuleNode({ data, selected }: NodeProps) {
  const nodeData = data as { label: string; meta: string; kind: string };
  return <div className={`graph-node ${nodeData.kind === "root" ? "root-node" : ""} ${selected ? "selected-node" : ""}`}><Handle type="target" position={Position.Left} className="graph-handle" /><div className="node-icon"><span /></div><div><strong>{nodeData.label}</strong><small>{nodeData.meta}</small></div><span className="node-menu">···</span><Handle type="source" position={Position.Right} className="graph-handle" /></div>;
}

const nodeTypes = { module: ModuleNode };

export function GraphView({ nodes, edges }: { nodes: FlowNode[]; edges: FlowEdge[] }) {
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const visibleEdges = useMemo(
    () => selectedNode ? edges.filter((edge) => edge.source === selectedNode || edge.target === selectedNode) : [],
    [edges, selectedNode]
  );
  const selectedLabel = nodes.find((node) => node.id === selectedNode)?.data.label;

  return <div className="graph-canvas"><div className="graph-hint">{selectedLabel ? <>Dependencies connected to <strong>{selectedLabel}</strong> · <button onClick={() => setSelectedNode(null)}>Clear selection</button></> : "Select a node to inspect its direct dependencies"}</div><ReactFlow nodes={nodes} edges={visibleEdges} nodeTypes={nodeTypes} onNodeClick={(_, node) => setSelectedNode(node.id)} onPaneClick={() => setSelectedNode(null)} defaultEdgeOptions={{ type: "smoothstep", animated: false, style: { stroke: "#607da8", strokeWidth: 2 } }} fitView fitViewOptions={{ padding: 0.18 }} minZoom={0.12} maxZoom={1.8} proOptions={{ hideAttribution: true }}><Background color="#dfe5ed" gap={22} size={1} /><MiniMap pannable zoomable nodeColor="#8a9bb2" maskColor="rgba(245,247,250,.72)" /><Controls /></ReactFlow></div>;
}
