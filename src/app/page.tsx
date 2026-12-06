import Link from "next/link";
import { ArrowRight, Boxes, CircleAlert, GitBranch, Network, ShieldCheck } from "lucide-react";
import { Topbar } from "@/components/topbar";
import { fetchDevtoolsSnapshot, summarizeGraph } from "@/lib/devtools";

export const dynamic = "force-dynamic";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ target?: string }> }) {
  const { target } = await searchParams;
  let snapshot: Awaited<ReturnType<typeof fetchDevtoolsSnapshot>> | null = null;
  let error = "";
  try { snapshot = await fetchDevtoolsSnapshot(target); } catch (cause) { error = cause instanceof Error ? cause.message : "Unable to connect"; }
  const summary = snapshot ? summarizeGraph(snapshot.graph) : null;
  const modules = summary?.modules ?? [];
  return <>
    <Topbar title="Overview" />
    <section className="page-content">
      <div className="welcome-row"><div><h2>Application architecture</h2><p>Live architecture metadata from your NestJS Devtools integration.</p></div><div className="snapshot-pill"><span className={`status-dot ${error ? "warning-dot" : "connected-dot"}`} />{error ? "Not connected" : snapshot?.target.name}</div></div>
      {error && <div className="connection-error"><CircleAlert size={18}/><div><strong>Cannot read NestJS snapshot</strong><p>{error}</p><span>Configure DEVTOOLS_TARGET_URL in .env.local, then restart the dashboard.</span></div><Link href="/settings">Setup guide <ArrowRight size={14}/></Link></div>}
      <div className="metric-grid">
        <article className="metric-card"><div className="metric-head"><span>Modules</span><Boxes size={17}/></div><strong>{summary?.modules.length ?? "—"}</strong><small>Detected in serialized graph</small></article>
        <article className="metric-card"><div className="metric-head"><span>Providers</span><GitBranch size={17}/></div><strong>{summary?.providers.length ?? "—"}</strong><small>Detected provider / injectable nodes</small></article>
        <article className="metric-card"><div className="metric-head"><span>Graph edges</span><Network size={17}/></div><strong>{summary?.edges.length ?? "—"}</strong><small>Relationships in snapshot</small></article>
        <article className="metric-card"><div className="metric-head"><span>Controllers</span><CircleAlert size={17}/></div><strong>{summary?.controllers.length ?? "—"}</strong><small>Detected controller nodes</small></article>
      </div>
      <div className="section-heading"><div><h3>Snapshot details</h3><p>Source data is read-only; no code execution endpoints are called.</p></div>{snapshot && <span className="count-pill">{snapshot.graph.nodes.length} nodes · {snapshot.graph.edges.length} edges</span>}</div>
      <div className="module-table"><div className="table-header"><span>NODE</span><span>TYPE</span><span>GLOBAL</span><span>RELATIONSHIPS</span><span>STATUS</span></div>
        {(snapshot?.graph.nodes ?? []).slice(0,10).map((node)=>{const links=snapshot!.graph.edges.filter((edge)=>edge.source===node.id||edge.target===node.id).length;return <div className="table-row" key={node.id}><span className="module-name"><span className="module-symbol">{node.kind.slice(0,1).toUpperCase()}</span><strong>{node.label}</strong></span><span>{node.kind}</span><span>{String(node.metadata.global ?? "—")}</span><span>{links}</span><span className="health healthy"><i/>Live</span></div>;})}
        {!snapshot && <div className="empty-hint">Connect a NestJS Devtools endpoint to see real application metadata.</div>}
      </div>
      <div className="notice"><ShieldCheck size={18}/><div><strong>Read-only collector</strong><p>The dashboard only requests GET /inspector/graph/snapshot. The interactive code execution endpoint is never used.</p></div><Link href="/settings">Configure <ArrowRight size={14}/></Link></div>
    </section>
  </>;
}
