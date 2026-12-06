import { Topbar } from "@/components/topbar";
import { GraphView } from "@/components/graph-view";
import { fetchDevtoolsSnapshot, graphToFlow } from "@/lib/devtools";

export const dynamic = "force-dynamic";

export default async function GraphPage({ searchParams }: { searchParams: Promise<{ target?: string; node?: string }> }) {
  const { target, node } = await searchParams;
  let graph = { nodes: [] as ReturnType<typeof graphToFlow>["nodes"], edges: [] as ReturnType<typeof graphToFlow>["edges"] };
  let error = "";
  try { const snapshot = await fetchDevtoolsSnapshot(target); graph = graphToFlow(snapshot.graph); }
  catch (cause) { error = cause instanceof Error ? cause.message : "Unable to load graph"; }
  return <><Topbar title="Dependency Graph"/><section className="page-content graph-page"><div className="welcome-row"><div><h2>Application relationships</h2><p>Nodes and edges are loaded from the selected NestJS application.</p></div><span className="count-pill">{graph.nodes.length} nodes · {graph.edges.length} edges</span></div>{error ? <div className="connection-error"><strong>Graph unavailable</strong><p>{error}</p></div> : <><div className="graph-toolbar"><div className="graph-legend"><span><i className="legend-root"/> Module</span><span><i className="legend-module"/> Provider / class</span></div><span className="demo-label">LIVE SNAPSHOT</span></div><GraphView nodes={graph.nodes} edges={graph.edges} initialNodeId={node}/></>}</section></>;
}
