"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, RefreshCw, Search, Terminal } from "lucide-react";

type LogEntry = { id:string; timestamp:string; severity:"DEBUG"|"INFO"|"WARNING"|"ERROR"|"FATAL"; message:string; context?:string; stack?:string };
type Payload = { logs:LogEntry[]; error?:string };

export function LogsExplorer() {
  const [logs,setLogs]=useState<LogEntry[]>([]);
  const [severity,setSeverity]=useState("ALL");
  const [query,setQuery]=useState("");
  const [expanded,setExpanded]=useState<string|null>(null);
  const [live,setLive]=useState(true);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");

  const load=useCallback(async()=>{
    try {
      const params=new URLSearchParams({limit:"500",severity,q:query});
      const response=await fetch(`/api/logs?${params}`,{cache:"no-store"});
      const payload=await response.json() as Payload;
      if(!response.ok) throw new Error(payload.error || "Unable to load application logs");
      setLogs(payload.logs); setError("");
    } catch(cause) { setError(cause instanceof Error?cause.message:"Unable to load logs"); }
    finally { setLoading(false); }
  },[severity,query]);

  useEffect(()=>{ void load(); if(!live)return; const timer=setInterval(()=>void load(),5000); return ()=>clearInterval(timer); },[load,live]);

  const counts=useMemo(()=>({error:logs.filter(x=>x.severity==="ERROR"||x.severity==="FATAL").length,warning:logs.filter(x=>x.severity==="WARNING").length,info:logs.filter(x=>x.severity==="INFO").length}),[logs]);
  const color=(level:string)=>level==="ERROR"||level==="FATAL"?"log-level error":level==="WARNING"?"log-level warning":level==="DEBUG"?"log-level debug":"log-level info";

  return <section className="page-content logs-page">
    <div className="welcome-row"><div><h2>Application Logs</h2><p>Logs forwarded by the GigFlex NestJS application. Auto-refresh every 5 seconds.</p></div><div className="routes-actions"><span className="count-pill">{live?"Live · 5s":"Paused"}</span><button className="route-refresh" onClick={()=>setLive(x=>!x)}>{live?"Pause":"Resume"}</button><button className="route-refresh" onClick={()=>void load()} disabled={loading}><RefreshCw size={14}/></button></div></div>
    <div className="metric-grid logs-summary">
      <article className="metric-card"><div className="metric-head"><span>Errors</span><AlertTriangle size={17}/></div><strong>{counts.error}</strong><small>In current result set</small></article>
      <article className="metric-card"><div className="metric-head"><span>Warnings</span><AlertTriangle size={17}/></div><strong>{counts.warning}</strong><small>In current result set</small></article>
      <article className="metric-card"><div className="metric-head"><span>Info</span><Terminal size={17}/></div><strong>{counts.info}</strong><small>In current result set</small></article>
      <article className="metric-card"><div className="metric-head"><span>Total loaded</span><Terminal size={17}/></div><strong>{logs.length}</strong><small>Latest 500 maximum</small></article>
    </div>
    <div className="logs-toolbar">
      <label className="logs-search"><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search message, context, stack trace…"/></label>
      <select value={severity} onChange={e=>setSeverity(e.target.value)} aria-label="Filter severity"><option value="ALL">All levels</option><option>ERROR</option><option>FATAL</option><option>WARNING</option><option>INFO</option><option>DEBUG</option></select>
    </div>
    {error&&<div className="connection-error"><AlertTriangle size={18}/><div><strong>Unable to load application logs</strong><p>{error}</p><span>Check Upstash configuration and confirm GigFlex is forwarding logs.</span></div></div>}
    <div className="logs-list">
      {logs.length?logs.map(log=><article className="log-row" key={log.id}>
        <button className="log-row-button" onClick={()=>setExpanded(x=>x===log.id?null:log.id)}>
          <span className={color(log.severity)}>{log.severity}</span><time>{new Date(log.timestamp).toLocaleString()}</time><span className="log-context">{log.context||"Application"}</span><span className="log-message">{log.message}</span><span className="log-expand">{expanded===log.id?"−":"+"}</span>
        </button>
        {expanded===log.id&&<div className="log-detail">{log.stack&&<><strong>Stack trace</strong><pre>{log.stack}</pre></>}{!log.stack&&<span>No stack trace attached.</span>}<button onClick={()=>void navigator.clipboard?.writeText([log.message,log.stack].filter(Boolean).join("\n"))}>Copy log</button></div>}
      </article>):!error&&<div className="empty-hint api-empty"><Terminal size={20}/><strong>{loading?"Loading logs…":"No application logs found"}</strong><p>Logs will appear after GigFlex is configured to forward NestJS logger output to NestLens.</p></div>}
    </div>
    <div className="health-note"><strong>Log collection</strong><p>Only messages sent through the NestJS Logger are collected. Request and library console output are not included by this first version. Avoid logging credentials, access tokens, personal data, or request bodies.</p></div>
  </section>;
}
