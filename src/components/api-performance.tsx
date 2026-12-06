"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, AlertTriangle, CheckCircle2, Clock3, RefreshCw, Server, TrendingUp, Zap } from "lucide-react";

type Endpoint = { method:string; route:string; requests:number; errors:number; errorRate:number; avgMs:number; p50:number; p95:number; p99:number; samples:number };
type Summary = { totalRequests:number; totalErrors:number; errorRate:number; avgMs:number; p50:number; p95:number; p99:number; requestsPerSecond:number; endpoints:Endpoint[]; batches:number; latest:string|null; oldest:string|null };
type Payload = { target:{id:string;name:string}; summary:Summary; error?:string };
type Health = { status:"up"|"down"|"unconfigured"; target?:{id:string;name:string}; latencyMs:number|null; statusCode:number|null; checkedAt:string; error?:string };

const number = (value:number, digits=0) => Number.isFinite(value) ? value.toLocaleString(undefined,{maximumFractionDigits:digits}) : "—";
const duration = (value:number) => `${number(value,1)} ms`;

export function ApiPerformance({ view = "health" }: { view?: "health" | "performance" }) {
  const [data,setData]=useState<Payload|null>(null);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(true);
  const [health,setHealth]=useState<Health|null>(null);
  const [healthHistory,setHealthHistory]=useState<Health[]>([]);
  const [checking,setChecking]=useState(false);

  const load=useCallback(async()=>{
    try {
      const response=await fetch("/api/metrics",{cache:"no-store"});
      const payload=await response.json() as Payload;
      if(!response.ok) throw new Error(payload.error || "Unable to load API metrics");
      setData(payload); setError("");
    } catch(cause) { setError(cause instanceof Error?cause.message:"Unable to load API metrics"); }
    finally { setLoading(false); }
  },[]);

  const checkHealth=useCallback(async()=>{
    setChecking(true);
    try {
      const response=await fetch("/api/health-check",{cache:"no-store"});
      const result=await response.json() as Health;
      setHealth(result);
      setHealthHistory(previous=>[result,...previous].slice(0,30));
    } catch(cause) {
      const result:Health={status:"down",latencyMs:null,statusCode:null,checkedAt:new Date().toISOString(),error:cause instanceof Error?cause.message:"Health check failed"};
      setHealth(result);
      setHealthHistory(previous=>[result,...previous].slice(0,30));
    } finally { setChecking(false); }
  },[]);

  useEffect(()=>{
    if (view !== "performance") return;
    void load();
    const metricsTimer=setInterval(()=>void load(),15000);
    return ()=>clearInterval(metricsTimer);
  },[load,view]);

  useEffect(()=>{
    if (view !== "health") return;
    void checkHealth();
    const healthTimer=setInterval(()=>void checkHealth(),60000);
    return ()=>clearInterval(healthTimer);
  },[checkHealth,view]);

  const summary=data?.summary;
  const endpoints=summary?.endpoints ?? [];
  const maxP95=Math.max(1,...endpoints.slice(0,8).map(item=>item.p95));
  const isUp=health?.status==="up";
  return <section className="page-content health-page">
    <div className="welcome-row">
      <div><h2>{view === "health" ? "API Health" : "Performance"}</h2><p>{view === "health" ? "Active health probes for your NestJS application." : "Request volume, errors, throughput, and latency across API endpoints."}</p></div>
      <div className="routes-actions"><span className="count-pill">{view === "health" ? "Health probe · 60s" : loading ? "Loading…" : "Metrics · 15s refresh"}</span><button className="route-refresh" onClick={()=>view === "health" ? void checkHealth() : void load()} disabled={view === "health" ? checking : loading} aria-label="Refresh"><RefreshCw size={14}/></button></div>
    </div>

    {view === "health" && <>
    <div id="health" className="health-hero">
      <div className="health-hero-icon">{isUp?<CheckCircle2 size={25}/>:<AlertTriangle size={25}/>}</div>
      <div><span className="health-overline">ACTIVE APPLICATION HEALTH CHECK</span><h2>{health?.status==="up"?"Application is UP":health?.status==="unconfigured"?"Health check not configured":checking&&!health?"Checking application…":"Application is DOWN"}</h2><p>{health?.target?.name ?? data?.target.name ?? "Selected target"}{health?.checkedAt?" · Checked "+new Date(health.checkedAt).toLocaleTimeString():""}</p></div>
      <span className={isUp?"health-state good":health?.status==="unconfigured"?"health-state":"health-state bad"}>{isUp?"UP":health?.status==="unconfigured"?"NOT CONFIGURED":"DOWN"}</span>
    </div>
    {health?.error&&<div className="connection-error"><AlertTriangle size={18}/><div><strong>{health.status==="unconfigured"?"Active check needs configuration":"Application health probe failed"}</strong><p>{health.error}</p><span>Probe runs server-side every 60 seconds while this dashboard page is open.</span></div></div>}
    <div className="metric-grid api-metric-grid">
      <article className="metric-card"><div className="metric-head"><span>Health response time</span><Clock3 size={17}/></div><strong>{health?.latencyMs!==null&&health?.latencyMs!==undefined?duration(health.latencyMs):"—"}</strong><small>{health?.statusCode? `HTTP ${health.statusCode}` : "GET health endpoint"}</small></article>
      <article className="metric-card"><div className="metric-head"><span>Health checks</span><Server size={17}/></div><strong>{number(healthHistory.length)}</strong><small>Recent checks in this page session</small></article>
      <article className="metric-card"><div className="metric-head"><span>Successful checks</span><CheckCircle2 size={17}/></div><strong>{number(healthHistory.filter(item=>item.status==="up").length)}</strong><small>Of recent checks in this session</small></article>
      <article className="metric-card"><div className="metric-head"><span>Next check</span><Clock3 size={17}/></div><strong>60 sec</strong><small>Automatic probe interval</small></article>
    </div>

    <div className="section-heading"><div><h3>Recent health checks</h3><p>Each check requests the configured application health endpoint</p></div><span className="count-pill">{healthHistory.length} checks</span></div>
    <div className="api-endpoint-list">
      {healthHistory.length?healthHistory.map((item,index)=><article className="api-endpoint-row" key={item.checkedAt+index}>
        <div className="api-endpoint-main"><span className={`route-method ${item.status==="up"?"get":"delete"}`}>{item.status.toUpperCase()}</span><code>{new Date(item.checkedAt).toLocaleString()}</code><span className="api-endpoint-requests">{item.latencyMs===null?"—":duration(item.latencyMs)}</span></div>
        {item.error&&<div className="api-endpoint-stats"><span className="api-error-value">{item.error}</span></div>}
      </article>):<div className="empty-hint api-empty"><Activity size={20}/><strong>Waiting for first health check</strong><p>The dashboard will probe the application endpoint automatically.</p></div>}
    </div>

    </>}

    {view === "performance" && <>
    <div id="performance" className="section-heading api-endpoint-heading"><div><h3>Request telemetry</h3><p>Passive metrics collected by the NestLens NestJS middleware</p></div><span className="count-pill">{number(summary?.batches ?? 0)} batches</span></div>
    {error && <div className="connection-error"><AlertTriangle size={18}/><div><strong>Metrics unavailable</strong><p>{error}</p><span>Configure Upstash storage and the NestLens metrics agent to collect application traffic.</span></div></div>}
    <div className="metric-grid api-metric-grid">
      <article className="metric-card"><div className="metric-head"><span>Total requests</span><Activity size={17}/></div><strong>{number(summary?.totalRequests ?? 0)}</strong><small>In retained telemetry window</small></article>
      <article className="metric-card"><div className="metric-head"><span>5xx errors</span><AlertTriangle size={17}/></div><strong>{number(summary?.totalErrors ?? 0)}</strong><small>{number(summary?.errorRate ?? 0,2)}% error rate</small></article>
      <article className="metric-card"><div className="metric-head"><span>Average latency</span><Clock3 size={17}/></div><strong>{summary?duration(summary.avgMs):"—"}</strong><small>Weighted by request count</small></article>
      <article className="metric-card"><div className="metric-head"><span>Throughput</span><Zap size={17}/></div><strong>{number(summary?.requestsPerSecond ?? 0,2)}</strong><small>Requests per second (window average)</small></article>
    </div>
    <div className="section-heading"><div><h3>Latency percentiles</h3><p>Measured from sampled request durations</p></div><span className="count-pill">{number(summary?.batches ?? 0)} batches retained</span></div>
    <div className="api-latency-grid">
      <article><span>P50</span><strong>{summary?duration(summary.p50):"—"}</strong><small>Median</small></article>
      <article><span>P95</span><strong>{summary?duration(summary.p95):"—"}</strong><small>95% of sampled requests</small></article>
      <article><span>P99</span><strong>{summary?duration(summary.p99):"—"}</strong><small>99% of sampled requests</small></article>
    </div>
    <div className="section-heading api-endpoint-heading"><div><h3>Endpoint performance</h3><p>Sorted by P95 latency · only normalized route paths are stored</p></div><span className="count-pill">{endpoints.length} endpoints</span></div>
    {endpoints.length ? <div className="api-endpoint-list">
      {endpoints.slice(0,20).map((item)=><article className="api-endpoint-row" key={item.method+item.route}>
        <div className="api-endpoint-main"><span className={`route-method ${item.method.toLowerCase()}`}>{item.method}</span><code>{item.route}</code><span className="api-endpoint-requests">{number(item.requests)} req</span></div>
        <div className="api-endpoint-stats"><span>Avg <b>{duration(item.avgMs)}</b></span><span>P95 <b>{duration(item.p95)}</b></span><span>P99 <b>{duration(item.p99)}</b></span><span>5xx <b className={item.errors?"api-error-value":""}>{number(item.errors)} ({number(item.errorRate,1)}%)</b></span></div>
        <div className="api-latency-track"><i style={{width:`${Math.max(2,item.p95/maxP95*100)}%`}}/></div>
      </article>)}
    </div> : <div className="empty-hint api-empty"><TrendingUp size={20}/><strong>No API telemetry yet</strong><p>Install the NestLens middleware in your NestJS app and send its batches to this dashboard. Metrics appear after the first flush.</p></div>}
    <div className="health-note"><strong>Monitoring behavior</strong><p>Active health probes run every 60 seconds while this dashboard page is open. The recent-check list is held in browser memory and resets when the page is closed. For continuous monitoring while nobody has the dashboard open, run a separate scheduled worker. Request telemetry remains passive and is sent by the NestJS middleware every 10 seconds.</p></div>
    </>}
  </section>;
}
