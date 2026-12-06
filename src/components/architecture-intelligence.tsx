"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Activity, AlertTriangle, ArrowRight, Boxes, GitBranch, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";

type Node = { id: string; label: string; kind: string; metadata: Record<string, unknown> };
type Edge = { id: string; source: string; target: string; metadata: Record<string, unknown> };
type Finding = { id: string; severity: "critical" | "warning" | "info"; rule: string; title: string; description: string; recommendation: string; nodeIds: string[]; nodeLabels: string[] };
type Payload = { target: { name: string }; graph: { nodes: Node[]; edges: Edge[] }; fetchedAt: string };
type AuditPayload = { findings: Finding[]; summary: { total: number; critical: number; warning: number; info: number } };

export function ArchitectureIntelligence() {
  const [snapshot, setSnapshot] = useState<Payload | null>(null);
  const [audit, setAudit] = useState<AuditPayload | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [graphResponse, auditResponse] = await Promise.all([
        fetch("/api/snapshot", { cache: "no-store" }),
        fetch("/api/architecture-audit", { cache: "no-store" })
      ]);
      const [graphBody, auditBody] = await Promise.all([graphResponse.json(), auditResponse.json()]);
      if (!graphResponse.ok) throw new Error(graphBody.error || "Unable to load architecture snapshot");
      if (!auditResponse.ok) throw new Error(auditBody.error || "Unable to run architecture audit");
      setSnapshot(graphBody); setAudit(auditBody);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to analyze architecture"); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const metrics = useMemo(() => {
    if (!snapshot || !audit) return null;
    const nodes = snapshot.graph.nodes;
    const edges = snapshot.graph.edges.filter(edge => nodes.some(node => node.id === edge.source) && nodes.some(node => node.id === edge.target));
    const degree = new Map<string, number>();
    for (const edge of edges) { degree.set(edge.source, (degree.get(edge.source) ?? 0) + 1); degree.set(edge.target, (degree.get(edge.target) ?? 0) + 1); }
    const providers = nodes.filter(node => /provider|injectable|service/.test(node.kind));
    const modules = nodes.filter(node => node.kind.includes("module"));
    const isolated = providers.filter(node => !degree.has(node.id));
    const hubs = modules.map(node => ({ node, links: degree.get(node.id) ?? 0 })).filter(item => item.links >= 12).sort((a,b) => b.links-a.links);
    const criticalPenalty = Math.min(audit.summary.critical * 15, 45);
    const warningPenalty = Math.min(audit.summary.warning * 5, 30);
    const infoPenalty = Math.min(audit.summary.info * 1, 5);
    const score = Math.max(0, Math.min(100, 100 - criticalPenalty - warningPenalty - infoPenalty));
    const grade = score >= 90 ? "Excellent" : score >= 80 ? "Healthy" : score >= 65 ? "Needs attention" : score >= 45 ? "At risk" : "Critical";
    return { nodes, edges, providers, modules, isolated, hubs, score, grade };
  }, [snapshot, audit]);

  return <section className="page-content intelligence-page">\n    <style jsx global>{`
.intelligence-page{padding-top:26px}.intelligence-hero{display:flex;align-items:center;gap:22px;padding:22px;border:1px solid #293750;border-radius:10px;background:linear-gradient(120deg,#172744,#111a2b);margin:5px 0 16px}.intelligence-score{width:112px;height:112px;flex:none;border:5px solid #405b91;border-radius:50%;display:flex;align-items:baseline;justify-content:center;align-content:center;flex-wrap:wrap;gap:2px}.intelligence-score span{width:100%;text-align:center;font:600 7px "DM Mono",monospace;color:#91a8d4;letter-spacing:.5px}.intelligence-score strong{font:700 37px "DM Mono",monospace;color:#e4ecff}.intelligence-score small{font:10px "DM Mono",monospace;color:#91a8d4}.intelligence-overview{flex:1}.intelligence-grade{display:inline-flex;padding:4px 7px;border-radius:5px;background:#1d3b35;color:#62d6ae;font:600 9px "DM Mono",monospace}.intelligence-overview h3{font:700 17px Manrope,sans-serif;color:#e6edf7;margin:8px 0 5px}.intelligence-overview p{font-size:10px;line-height:1.6;color:#91a3b9;margin:0;max-width:650px}.intelligence-icon{color:#9bb2ff;padding:12px}.intelligence-columns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px;margin-top:14px}.intelligence-panel{min-width:0;border:1px solid #293750;border-radius:9px;background:#111a2b;padding:15px}.intelligence-panel>header{display:flex;align-items:center;justify-content:space-between;gap:10px;padding-bottom:12px;border-bottom:1px solid #293750}.intelligence-panel>header h3{font-size:12px;color:#dce6f5;margin:0 0 4px}.intelligence-panel>header p{font-size:9px;color:#8292a9;margin:0}.intelligence-panel>header>a{display:flex;align-items:center;gap:5px;color:#a8baff;font-size:9px;white-space:nowrap}.intelligence-finding{display:flex;align-items:flex-start;gap:10px;padding:12px 0;border-bottom:1px solid #243149}.intelligence-finding>div{flex:1;min-width:0}.intelligence-finding strong,.intelligence-hotspot strong{font-size:10px;color:#dce6f5}.intelligence-finding p{font-size:9px;line-height:1.55;color:#91a3b9;margin:5px 0}.intelligence-finding a,.intelligence-hotspot a{font-size:9px;color:#a8baff}.intelligence-hotspot{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 0;border-bottom:1px solid #243149}.intelligence-hotspot>div{display:grid;gap:4px;min-width:0}.intelligence-hotspot small{font-size:9px;color:#8292a9}.intelligence-empty{display:flex;align-items:center;gap:8px;padding:20px 0;color:#8b9db4;font-size:10px}.intelligence-note{display:flex;align-items:flex-start;gap:9px;margin-top:14px;padding:12px 14px;border:1px solid #594526;border-radius:8px;background:#332719;color:#e7bd79}.intelligence-note p{margin:0;font-size:9px;line-height:1.6;color:#c9a977}.intelligence-note strong{color:#f0ca8b}@media(max-width:760px){.intelligence-hero{gap:13px;padding:15px}.intelligence-score{width:88px;height:88px}.intelligence-score strong{font-size:29px}.intelligence-icon{display:none}.intelligence-columns{grid-template-columns:1fr}}
`}</style>
    <div className="welcome-row"><div><h2>Architecture intelligence</h2><p>Evidence-based signals from the current NestJS dependency snapshot.</p></div><button className="route-refresh" onClick={() => void load()} disabled={loading} aria-label="Refresh intelligence"><RefreshCw size={14}/></button></div>
    {error ? <div className="connection-error"><AlertTriangle size={18}/><div><strong>Could not analyze architecture</strong><p>{error}</p></div></div> : loading && !metrics ? <div className="empty-hint">Analyzing architecture snapshot…</div> : metrics && audit && snapshot ? <>
      <div className="intelligence-hero">
        <div className="intelligence-score"><span>ARCHITECTURE SCORE</span><strong>{metrics.score}</strong><small>/ 100</small></div>
        <div className="intelligence-overview"><span className="intelligence-grade">{metrics.grade}</span><h3>{snapshot.target.name}</h3><p>Deterministic score based on detected dependency cycles and audit warnings. It is a directional engineering signal, not a certification.</p></div>
        <div className="intelligence-icon"><Sparkles size={23}/></div>
      </div>
      <div className="metric-grid intelligence-metrics">
        <article className="metric-card"><div className="metric-head"><span>Modules</span><Boxes size={17}/></div><strong>{metrics.modules.length}</strong><small>Runtime module nodes</small></article>
        <article className="metric-card"><div className="metric-head"><span>Providers</span><GitBranch size={17}/></div><strong>{metrics.providers.length}</strong><small>Provider-like nodes</small></article>
        <article className="metric-card"><div className="metric-head"><span>Cycles</span><Activity size={17}/></div><strong>{audit.summary.critical}</strong><small>Detected circular paths</small></article>
        <article className="metric-card"><div className="metric-head"><span>Audit signals</span><ShieldCheck size={17}/></div><strong>{audit.summary.total}</strong><small>All severities</small></article>
      </div>
      <div className="intelligence-columns">
        <article className="intelligence-panel"><header><div><h3>Recommended attention</h3><p>Prioritized from current audit findings</p></div><Link href="/architecture-audit">Full audit <ArrowRight size={13}/></Link></header>
          {audit.findings.slice(0,5).map(finding => <div className="intelligence-finding" key={finding.id}><span className={"audit-severity " + finding.severity}>{finding.severity}</span><div><strong>{finding.title}</strong><p>{finding.recommendation}</p>{finding.nodeIds[0] && <Link href={"/graph?node=" + encodeURIComponent(finding.nodeIds[0])}>Inspect component →</Link>}</div></div>)}
          {!audit.findings.length && <div className="intelligence-empty"><ShieldCheck size={18}/>No audit findings detected in this snapshot.</div>}
        </article>
        <article className="intelligence-panel"><header><div><h3>Structural hotspots</h3><p>Modules with 12 or more graph relationships</p></div><span className="count-pill">{metrics.hubs.length} found</span></header>
          {metrics.hubs.slice(0,6).map(({node,links}) => <div className="intelligence-hotspot" key={node.id}><div><strong>{node.label}</strong><small>{links} relationships</small></div><Link href={"/impact-analysis"}>Analyze impact →</Link></div>)}
          {!metrics.hubs.length && <div className="intelligence-empty">No highly connected modules detected.</div>}
        </article>
      </div>
      <div className="intelligence-note"><AlertTriangle size={15}/><p><strong>Interpretation:</strong> Isolated providers ({metrics.isolated.length}) are not automatically dead code. The snapshot does not prove whether a provider executes at runtime. Score weights are intentionally transparent and heuristic; review the underlying findings before acting.</p></div>
      <div className="routes-footnote">Read-only analysis · {snapshot.target.name} · Snapshot {new Date(snapshot.fetchedAt).toLocaleString()}</div>
    </> : null}
  </section>;
}
