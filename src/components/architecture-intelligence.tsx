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

  return <section className="page-content intelligence-page">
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
