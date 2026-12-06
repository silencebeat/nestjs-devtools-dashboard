"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, ShieldCheck, ChevronDown, RefreshCw, FileJson } from "lucide-react";

type Route = {
  id: string; path: string; method: string; summary: string; description: string;
  operationId: string; tags: string[]; deprecated: boolean; auth: string[];
  parameters: { name: string; in: string; required: boolean; description: string; type: string }[];
  requestBody: string[]; responses: { status: string; description: string }[];
};
type Payload = { title: string; version: string; routes: Route[]; target: { name: string }; fetchedAt: string };

const methodClass: Record<string, string> = {
  GET: "route-method get", POST: "route-method post", PUT: "route-method put",
  PATCH: "route-method patch", DELETE: "route-method delete",
  OPTIONS: "route-method options", HEAD: "route-method head", TRACE: "route-method trace"
};

export function RoutesExplorer() {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [method, setMethod] = useState("ALL");
  const [tag, setTag] = useState("ALL");
  const [expanded, setExpanded] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/routes", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Unable to load routes");
      setData(payload);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load routes");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const tags = useMemo(() => [...new Set((data?.routes ?? []).flatMap((route) => route.tags))].sort(), [data]);
  const filtered = useMemo(() => (data?.routes ?? []).filter((route) => {
    const text = [route.path, route.method, route.summary, route.description, route.operationId, ...route.tags].join(" ").toLowerCase();
    return (method === "ALL" || route.method === method) && (tag === "ALL" || route.tags.includes(tag)) && text.includes(query.toLowerCase());
  }), [data, method, tag, query]);

  const grouped = useMemo(() => filtered.reduce<Record<string, Route[]>>((acc, route) => {
    const key = route.tags[0] || "Untagged";
    (acc[key] ??= []).push(route);
    return acc;
  }, {}), [filtered]);

  return <section className="page-content routes-page">
    <div className="welcome-row"><div><h2>{data?.title || "API endpoints"}</h2><p>Routes discovered from the NestJS Swagger / OpenAPI document. Read-only explorer.</p></div><div className="routes-actions"><span className="count-pill">{loading ? "Loading…" : `${filtered.length} / ${data?.routes.length ?? 0} endpoints`}</span><button className="route-refresh" onClick={() => void load()} disabled={loading} aria-label="Refresh routes"><RefreshCw size={14}/></button></div></div>
    {error ? <div className="connection-error"><FileJson size={18}/><div><strong>Could not load API routes</strong><p>{error}</p><span>Make sure Swagger is enabled and exposes GET /api/docs-json on this NestJS target.</span></div></div> : <>
      <div className="routes-toolbar"><label className="routes-search"><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search path, handler, summary…"/></label><select value={method} onChange={(event) => setMethod(event.target.value)}><option value="ALL">All methods</option>{["GET","POST","PUT","PATCH","DELETE","OPTIONS","HEAD"].map((item)=><option key={item}>{item}</option>)}</select><select value={tag} onChange={(event) => setTag(event.target.value)}><option value="ALL">All groups</option>{tags.map((item)=><option key={item}>{item}</option>)}</select></div>
      {loading && !data ? <div className="empty-hint">Loading OpenAPI specification…</div> : !filtered.length ? <div className="empty-hint">No endpoints match your filters.</div> : Object.entries(grouped).map(([group, routes])=><div className="route-group" key={group}><div className="route-group-title"><strong>{group}</strong><span>{routes.length} endpoints</span></div>{routes.map((route)=><article className={`route-item ${expanded === route.id ? "expanded" : ""}`} key={route.id}>
        <button className="route-summary" onClick={() => setExpanded(expanded === route.id ? null : route.id)}><span className={methodClass[route.method] || "route-method"}>{route.method}</span><code>{route.path}</code><span className="route-description">{route.summary || route.operationId || "No summary provided"}</span>{route.deprecated && <span className="route-deprecated">Deprecated</span>}{route.auth.length > 0 && <span className="route-auth" title={`Security: ${route.auth.join(", ")}`}><ShieldCheck size={13}/></span>}<ChevronDown size={15} className="route-chevron"/></button>
        {expanded === route.id && <div className="route-details"><p>{route.description || "No description provided."}</p><div className="route-detail-grid"><div><label>Operation ID</label><code>{route.operationId || "—"}</code></div><div><label>Authentication</label><span>{route.auth.join(", ") || "Not specified"}</span></div><div><label>Request body</label><span>{route.requestBody.join(", ") || "None"}</span></div></div>
          {route.parameters.length > 0 && <div className="route-detail-section"><label>Parameters</label><div className="route-parameter-list">{route.parameters.map((param,index)=><div key={`${param.in}-${param.name}-${index}`}><code>{param.name}</code><span>{param.in}</span><small>{param.type}{param.required ? " · required" : ""}</small>{param.description && <p>{param.description}</p>}</div>)}</div></div>}
          {route.responses.length > 0 && <div className="route-detail-section"><label>Responses</label><div className="route-responses">{route.responses.map((response)=><span key={response.status}><code>{response.status}</code>{response.description}</span>)}</div></div>}
        </div>}
      </article>)}</div>)}
      <div className="routes-footnote">OpenAPI {data?.version || "specification"} · {data?.target.name} · Refreshed {data ? new Date(data.fetchedAt).toLocaleTimeString() : "—"}</div>
    </>}
  </section>;
}
