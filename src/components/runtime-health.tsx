"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, AlertTriangle, CheckCircle2, Clock3, RefreshCw, Server } from "lucide-react";

type Health = { status: "healthy" | "unavailable"; target?: {name:string}; latencyMs:number; nodeCount?:number; edgeCount?:number; checkedAt:string; error?:string };

export function RuntimeHealth() {
  const [health,setHealth] = useState<Health|null>(null);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const response = await fetch("/api/health",{cache:"no-store"}); const body = await response.json() as Health; setHealth(body); if (!response.ok) setError(body.error || "Target unavailable"); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Health check failed"); setHealth(null); }
    finally { setLoading(false); }
  },[]);
  useEffect(()=>{ void load(); },[load]);
  const healthy = health?.status === "healthy";
  return <section className="page-content health-page">
    <div className="welcome-row"><div><h2>Runtime health</h2><p>Connectivity and snapshot responsiveness of the selected NestJS Devtools target.</p></div><button className="route-refresh" onClick={()=>void load()} disabled={loading} aria-label="Refresh health"><RefreshCw size={14}/></button></div>
    <div className="health-hero"><div className="health-hero-icon">{healthy?<CheckCircle2 size={25}/>:<AlertTriangle size={25}/>}</div><div><span className="health-overline">DEVTOOLS CONNECTION</span><h2>{loading&&!health?"Checking target…":healthy?"Connected":"Unavailable"}</h2><p>{health?.target?.name || "Selected target"}{health?" · Checked "+new Date(health.checkedAt).toLocaleTimeString():""}</p></div><span className={healthy?"health-state good":"health-state bad"}>{healthy?"HEALTHY":"NOT CONNECTED"}</span></div>
    {error&&<div className="connection-error"><AlertTriangle size={18}/><div><strong>Health check failed</strong><p>{error}</p><span>Only the configured Devtools snapshot endpoint is checked. This does not assert application business/API health.</span></div></div>}
    <div className="metric-grid"><article className="metric-card"><div className="metric-head"><span>Response time</span><Clock3 size={17}/></div><strong>{health?health.latencyMs+" ms":"—"}</strong><small>Server-side snapshot request</small></article><article className="metric-card"><div className="metric-head"><span>Graph nodes</span><Server size={17}/></div><strong>{health?.nodeCount??"—"}</strong><small>Nodes in latest snapshot</small></article><article className="metric-card"><div className="metric-head"><span>Relationships</span><Activity size={17}/></div><strong>{health?.edgeCount??"—"}</strong><small>Edges in latest snapshot</small></article><article className="metric-card"><div className="metric-head"><span>Last check</span><Clock3 size={17}/></div><strong>{health?new Date(health.checkedAt).toLocaleTimeString():"—"}</strong><small>Manual refresh; no background polling</small></article></div>
    <div className="health-note"><strong>Monitoring scope</strong><p>NestLens verifies that the Devtools graph snapshot can be fetched and parsed. It does not call an application /health route, collect CPU or memory metrics, or retain historical uptime data.</p></div>
  </section>;
}
