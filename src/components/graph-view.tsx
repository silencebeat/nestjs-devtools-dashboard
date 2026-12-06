"use client";

import { useEffect, useMemo, useState } from "react";
import { Background, Controls, Handle, MiniMap, Position, ReactFlow, ReactFlowProvider, useReactFlow, type NodeProps } from "@xyflow/react";
import "@xyflow/react/dist/style.css";

type FlowNode = { id: string; position: { x: number; y: number }; data: { label: string; meta: string; kind: string }; type?: string };
type FlowEdge = { id: string; source: string; target: string };

function ModuleNode({ data, selected }: NodeProps) {
  const nodeData = data as { label: string; meta: string; kind: string };
  return <div className={`graph-node ${nodeData.kind === "root" ? "root-node" : ""} ${selected ? "selected-node" : ""}`}><Handle type="target" position={Position.Left} className="graph-handle" /><div className="node-icon"><span /></div><div><strong>{nodeData.label}</strong><small>{nodeData.meta}</small></div><span className="node-menu">···</span><Handle type="source" position={Position.Right} className="graph-handle" /></div>;
}

const nodeTypes = { module: ModuleNode };

function FocusedGraph({ nodes, edges, initialNodeId }: { nodes: FlowNode[]; edges: FlowEdge[]; initialNodeId?: string }) {
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const { fitView } = useReactFlow();

  // Sync the URL-selected node after graph data is available or when navigation changes it.
  useEffect(() => {
    if (!initialNodeId) {
      setSelectedNode(null);
      return;
    }
    setSelectedNode(nodes.some((node) => node.id === initialNodeId) ? initialNodeId : null);
  }, [initialNodeId, nodes]);

  const neighborhood = useMemo(() => {
    if (!selectedNode) return { nodes, edges: [] as FlowEdge[] };
    const connectedEdges = edges.filter((edge) => edge.source === selectedNode || edge.target === selectedNode);
    const connectedIds = new Set([selectedNode, ...connectedEdges.map((edge) => edge.source), ...connectedEdges.map((edge) => edge.target)]);
    const selected = nodes.find((node) => node.id === selectedNode);
    const incoming = connectedEdges.filter((edge) => edge.target === selectedNode).map((edge) => edge.source);
    const outgoing = connectedEdges.filter((edge) => edge.source === selectedNode).map((edge) => edge.target);
    const uniqueIncoming = [...new Set(incoming)].filter((id) => id !== selectedNode);
    const uniqueOutgoing = [...new Set(outgoing)].filter((id) => id !== selectedNode && !uniqueIncoming.includes(id));
    const focusedNodes: FlowNode[] = [];
    if (selected) focusedNodes.push({ ...selected, position: { x: 0, y: 0 } });
    const placeColumn = (ids: string[], x: number) => {
      const spacing = 100;
      const startY = -((ids.length - 1) * spacing) / 2;
      ids.forEach((id, index) => {
        const node = nodes.find((item) => item.id === id);
        if (node) focusedNodes.push({ ...node, position: { x, y: startY + index * spacing } });
      });
    };
    placeColumn(uniqueIncoming, -360);
    placeColumn(uniqueOutgoing, 360);
    return { nodes: focusedNodes, edges: connectedEdges.filter((edge) => connectedIds.has(edge.source) && connectedIds.has(edge.target)) };
  }, [nodes, edges, selectedNode]);

  useEffect(() => {
    if (selectedNode) {
      const frame = requestAnimationFrame(() => fitView({ padding: 0.28, duration: 250, maxZoom: 1.25 }));
      return () => cancelAnimationFrame(frame);
    }
  }, [selectedNode, neighborhood.nodes.length, fitView]);

  const selectedLabel = nodes.find((node) => node.id === selectedNode)?.data.label;

  return <div className="graph-canvas"><div className="graph-hint">{selectedLabel ? <>Showing direct dependencies of <strong>{selectedLabel}</strong> ({neighborhood.nodes.length - 1}) · <button onClick={() => setSelectedNode(null)}>Back to all nodes</button></> : "Select a node to inspect only its direct dependencies"}</div><ReactFlow nodes={neighborhood.nodes} edges={neighborhood.edges} nodeTypes={nodeTypes} onNodeClick={(_, node) => setSelectedNode(node.id)} onPaneClick={() => setSelectedNode(null)} defaultEdgeOptions={{ type: "smoothstep", animated: false, style: { stroke: "#607da8", strokeWidth: 2 } }} fitView fitViewOptions={{ padding: 0.22 }} minZoom={0.12} maxZoom={1.8} proOptions={{ hideAttribution: true }}><Background color="#dfe5ed" gap={22} size={1} /><MiniMap pannable zoomable nodeColor="#8a9bb2" maskColor="rgba(245,247,250,.72)" /><Controls /></ReactFlow></div>;
}

export function GraphView({ nodes, edges, initialNodeId }: { nodes: FlowNode[]; edges: FlowEdge[]; initialNodeId?: string }) {
  return <ReactFlowProvider><FocusedGraph nodes={nodes} edges={edges} initialNodeId={initialNodeId} /></ReactFlowProvider>;
}
