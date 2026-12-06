"use client";

import { Background, Controls, MiniMap, ReactFlow, type Edge, type Node } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { graphEdges, graphNodes } from "@/lib/mock-data";

function ModuleNode({ data }: { data: { label: string; meta: string; kind: string } }) {
  return <div className={`graph-node ${data.kind === "root" ? "root-node" : ""}`}><div className="node-icon"><span /></div><div><strong>{data.label}</strong><small>{data.meta}</small></div><span className="node-menu">···</span></div>;
}

const nodeTypes = { module: ModuleNode };

export function GraphView() {
  return <div className="graph-canvas"><ReactFlow nodes={graphNodes as Node[]} edges={graphEdges as Edge[]} nodeTypes={nodeTypes} fitView fitViewOptions={{ padding: 0.18 }} minZoom={0.25} maxZoom={1.5} proOptions={{ hideAttribution: true }}><Background color="#dfe5ed" gap={22} size={1} /><MiniMap pannable zoomable nodeColor="#8a9bb2" maskColor="rgba(245,247,250,.72)" /><Controls /></ReactFlow></div>;
}
