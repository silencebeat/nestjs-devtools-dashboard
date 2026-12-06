"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, AlertCircle, Info, RefreshCw, ShieldCheck } from "lucide-react";

type Finding = { id:string; severity:"critical"|"warning"|"info"; rule:string; title:string; description:string; recommendation:string; nodeIds:string[]; nodeLabels:string[] };
type Payload = { target:{name:string}; summary:{total:number;critical:number;warning:number;info:number}; findings:Finding[]; nodeCount:number; edgeCount:number; fetchedAt:string };

const icon = { critical: AlertCircle, warning: AlertTriangle, info: Info };
export function ArchitectureAudit() {
  const [data,setData] = useState<Payload|null>(null);
  const [error,setError] = useState("");
  const [loading,setLoading] = useState(true);
  const [filter,setFilter] = useState("all");
  const load = useCallback(async()=>{
    setLoading(true); setError("");
    try { const response=await fetch("/api/architecture-audit",{cache:"no-store"}); const body=await response.json(); if(!response.ok) throw new Error(body.error||"Unable to analyze architecture"); setData(body); }
    catch(cause){setError(cause instanceof Error?cause.message:"Unable to analyze architecture");}
    finally{setLoading(false);}
  },[]);
  useEffect(()=>{void load();},[load]);
  const findings=useMemo(()=> (data?.findings??[]).filter((item)=>filter==="all"||item.severity===filter),[data,filter]);
  return <section className="page-content audit-page">
    <div className="welcome-row"><div><h2>Architecture health</h2><p>Static checks against the live NestJS dependency snapshot. No application code is executed.</p></div><div className="routes-actions"><span className="count-pill">{loading?"Analyzing…":data?.target.name}</span><button className="route-refresh" onClick={()=>void load()} disabled={loading} aria-label="Refresh audit"><RefreshCw size={14}/></button></div></div>
    {error?<div className="connection-error"><AlertTriangle size={18}/><div><strong>Could not run architecture audit</strong><p>{error}</p><span>Check that the NestJS Devtools snapshot endpoint is reachable.</span></div></div>:<>
      <div className="audit-summary">
        <article><span>Total findings</span><strong>{data?.summary.total??"—"}</strong><small>{data?.nodeCount??0} nodes · {data?.edgeCount??0} relationships</small></article>
        <article><span>Critical</span><strong className="audit-critical">{data?.summary.critical??"—"}</strong><small>Dependency cycles</small></article>
        <article><span>Warnings</span><strong className="audit-warning">{data?.summary.warning??"—"}</strong><small>Needs manual review</small></article>
        <article><span>Informational</span><strong>{data?.summary.info??"—"}</strong><small>Observations</small></article>
      </div>
      <div className="audit-toolbar"><div><h3>Findings</h3><p>Signals are based only on relationships exposed by the snapshot.</p></div><select value={filter} onChange={(event)=>setFilter(event.target.value)}><option value="all">All severities</option><option value="critical">Critical</option><option value="warning">Warning</option><option value="info">Info</option></select></div>
      {loading&&!data?<div className="empty-hint">Analyzing dependency snapshot…</div>:!findings.length?<div className="audit-empty"><ShieldCheck size={22}/><strong>No findings for this filter</strong><span>Either the graph has no matching signals or there is not enough metadata to evaluate them.</span></div>:<div className="audit-findings">{findings.map((finding)=>{const Icon=icon[finding.severity];return <article className="audit-finding" key={finding.id}><div className="audit-finding-head"><span className={`audit-severity ${finding.severity}`}><Icon size={13}/>{finding.severity}</span><code>{finding.rule}</code></div><h4>{finding.title}</h4><p>{finding.description}</p><div className="audit-recommendation"><strong>Recommendation</strong><span>{finding.recommendation}</span></div><div className="audit-node-list">{finding.nodeLabels.map((label,index)=><Link key={finding.nodeIds[index]} href={`/graph?node=${encodeURIComponent(finding.nodeIds[index])}`}>{label}</Link>)}</div></article>})}</div>}
      <div className="routes-footnote">Read-only analysis · {data?.target.name} · {data?new Date(data.fetchedAt).toLocaleTimeString():"—"}</div>
    </>}
  </section>;
}
