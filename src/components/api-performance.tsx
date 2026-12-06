"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, AlertTriangle, Clock3, RefreshCw, TrendingUp, Zap } from "lucide-react";

type Endpoint = { method:string; route:string; requests:number; errors:number; errorRate:number; avgMs:number; p50:number; p95:number; p99:number; samples:number };
type Summary = { totalRequests:number; totalErrors:number; errorRate:number; avgMs:number; p50:number; p95:number; p99:number; requestsPerSecond:number; endpoints:Endpoint[]; batches:number; latest:string|null; oldest:string|null };
type Payload = { target:{id:string;name:string}; summary:Summary; error?:string };

const number = (value:number, digits=0) => Number.isFinite(value) ? value.toLocaleString(undefined,{maximumFractionDigits:digits}) : "—";
const duration = (value:number) => `${number(value,1)} ms`;

export function ApiPerformance() {
  const [data,setData]=useState<Payload|null>(null);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(true);
  const load=useCallback(async()=>{
    try {
      const response=await fetch("/api/metrics",{cache:"no-store"});
      const payload=await response.json() as Payload;
      if(!response.ok) throw new Error(payload.error || "Unable to load API metrics");
      setData(payload); setError("");
    } catch(cause) { setError(cause instanceof Error?cause.message:"Unable to load API metrics"); }
    finally { setLoading(false); }
  },[]);
  useEffect(()=>{void load(); const timer=setInterval(()=>void load(),15000); return ()=>clearInterval(timer);},[load]);
  const summary=data?.summary;
  const endpoints=summary?.endpoints ?? [];
  const maxP95=Math.max(1,...endpoints.slice(0,8).map(item=>item.p95));
  return <section className="page-content health-page">
    <div className="welcome-row">
      <div><h2>API Health &amp; Performance</h2><p>Request volume, latency percentiles, and server error rates from your NestJS application.</p></div>
      <div className="routes-actions"><span className="count-pill">{loading?"Loading…":"Auto refresh · 15s"}</span><button className="route-refresh" onClick={()=>void load()} disabled={loading} aria-label="Refresh metrics"><RefreshCw size={14}/></button></div>
    </div>
    {error && <div className="connection-error"><AlertTriangle size={18}/><div><strong>Metrics unavailable</strong><p>{error}</p><span>Configure Upstash storage and the NestLens metrics agent to start collecting application traffic.</span></div></div>}
    <div className="health-hero">
      <div className="health-hero-icon"><Activity size={25}/></div>
      <div><span className="health-overline">APPLICATION TELEMETRY</span><h2>{summary?.batches ? "Collecting metrics" : "Waiting for telemetry"}</h2><p>{data?.target.name ?? "Selected target"}{summary?.latest ? " · Last batch "+new Date(summary.latest).toLocaleTimeString() : ""}</p></div>
      <span className={summary?.batches?"health-state good":"health-state bad"}>{summary?.batches?"AGENT CONNECTED":"NO DATA"}</span>
    </div>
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
      {endpoints.slice(0,20).map((item)=> <article className="api-endpoint-row" key={item.method+item.route}>
        <div className="api-endpoint-main"><span className={`route-method ${item.method.toLowerCase()}`}>{item.method}</span><code>{item.route}</code><span className="api-endpoint-requests">{number(item.requests)} req</span></div>
        <div className="api-endpoint-stats"><span>Avg <b>{duration(item.avgMs)}</b></span><span>P95 <b>{duration(item.p95)}</b></span><span>P99 <b>{duration(item.p99)}</b></span><span>5xx <b className={item.errors?"api-error-value":""}>{number(item.errors)} ({number(item.errorRate,1)}%)</b></span></div>
        <div className="api-latency-track"><i style={{width:`${Math.max(2,item.p95/maxP95*100)}%`}}/></div>
      </article>)}
    </div> : <div className="empty-hint api-empty"><TrendingUp size={20}/><strong>No API telemetry yet</strong><p>Install the NestLens middleware in your NestJS app and send its batches to this dashboard. Metrics will appear here after the first flush.</p></div>}
    <div className="health-note"><strong>Collection and retention</strong><p>Metrics are aggregated by HTTP method and normalized route. Request counts, 5xx errors, average duration, and sampled P50/P95/P99 are retained in Upstash (latest 1,000 batches per target). The dashboard refreshes every 15 seconds. This is application instrumentation, not synthetic uptime monitoring.</p></div>
  </section>;
}
