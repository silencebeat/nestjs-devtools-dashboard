"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, ShieldCheck, ChevronDown, RefreshCw, FileJson, Play, LockKeyhole } from "lucide-react";

type Parameter = { name: string; in: string; required: boolean; description: string; type: string };
type Route = {
  id: string; path: string; method: string; summary: string; description: string;
  operationId: string; tags: string[]; deprecated: boolean; auth: string[];
  parameters: Parameter[]; requestBody: string[]; responses: { status: string; description: string }[];
};
type Payload = { title: string; version: string; routes: Route[]; target: { name: string }; executionBaseUrl: string; fetchedAt: string };
type AuthMode = "none" | "bearer" | "basic" | "apiKey" | "custom" | "cookie";
type Result = { status: number; duration: number; body: string; headers: string };

const methodClass: Record<string, string> = {
  GET: "route-method get", POST: "route-method post", PUT: "route-method put",
  PATCH: "route-method patch", DELETE: "route-method delete",
  OPTIONS: "route-method options", HEAD: "route-method head", TRACE: "route-method trace"
};
const writeMethods = new Set(["POST", "PUT", "PATCH", "DELETE"]);
function RouteResult({ result }: { result: Result | { error: string } }) {
  if ("error" in result) {
    return <div className="route-result"><p className="route-result-error">{result.error}</p></div>;
  }

  return (
    <div className="route-result">
      <div className="route-result-meta">
        <strong>HTTP {result.status}</strong>
        <span>{result.duration} ms</span>
      </div>
      <label>Response body</label>
      <pre>{result.body}</pre>
      <label>Response headers</label>
      <pre>{result.headers}</pre>
    </div>
  );
}


function basicToken(username: string, password: string) {
  const bytes = new TextEncoder().encode(username + ":" + password);
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary);
}

export function RoutesExplorer() {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [method, setMethod] = useState("ALL");
  const [tag, setTag] = useState("ALL");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<AuthMode>("none");
  const [token, setToken] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [apiKeyName, setApiKeyName] = useState("x-api-key");
  const [headerName, setHeaderName] = useState("X-Custom-Header");
  const [headerValue, setHeaderValue] = useState("");
  const [params, setParams] = useState<Record<string, Record<string, string>>>({});
  const [bodies, setBodies] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, Result | { error: string }>>({});
  const [running, setRunning] = useState<string | null>(null);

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

  function updateParam(routeId: string, key: string, value: string) {
    setParams((current) => ({ ...current, [routeId]: { ...current[routeId], [key]: value } }));
  }

  async function execute(route: Route) {
    if (!data || running) return;
    if (writeMethods.has(route.method) && !window.confirm(`Execute ${route.method} ${route.path}? This may modify data in the target API.`)) return;
    setRunning(route.id);
    setResults((current) => { const next = { ...current }; delete next[route.id]; return next; });
    const started = performance.now();
    try {
      const values = params[route.id] ?? {};
      const path = route.path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
        const value = values[`path:${name}`];
        if (value === undefined || value === "") throw new Error(`Path parameter "${name}" is required.`);
        return encodeURIComponent(value);
      });
      const url = new URL(data.executionBaseUrl.replace(/\/$/, "") + (path.startsWith("/") ? path : `/${path}`));
      route.parameters.filter((item) => item.in === "query" && values[`query:${item.name}`] !== undefined && values[`query:${item.name}`] !== "").forEach((item) => url.searchParams.set(item.name, values[`query:${item.name}`]));
      const headers = new Headers({ Accept: "application/json" });
      let credentials: RequestCredentials = "omit";
      if (authMode === "bearer" && token) headers.set("Authorization", `Bearer ${token}`);
      if (authMode === "basic") headers.set("Authorization", `Basic ${basicToken(username, password)}`);
      if (authMode === "apiKey" && token) headers.set(apiKeyName || "x-api-key", token);
      if (authMode === "custom" && headerName.trim() && headerValue) headers.set(headerName.trim(), headerValue);
      if (authMode === "cookie") credentials = "include";
      const body = bodies[route.id] ?? "";
      if (body && !["GET", "HEAD"].includes(route.method)) {
        headers.set("Content-Type", "application/json");
      }
      const response = await fetch(url, {
        method: route.method,
        headers,
        body: body && !["GET", "HEAD"].includes(route.method) ? body : undefined,
        credentials,
        redirect: "manual"
      });
      const responseText = await response.text();
      const responseHeaders = [...response.headers.entries()].map(([key, value]) => `${key}: ${value}`).join("\n");
      setResults((current) => ({ ...current, [route.id]: {
        status: response.status, duration: Math.round(performance.now() - started),
        body: responseText || "(empty response)", headers: responseHeaders || "(no readable response headers)"
      } }));
    } catch (cause) {
      setResults((current) => ({ ...current, [route.id]: { error: cause instanceof Error ? cause.message : "Request failed. Check target CORS configuration." } }));
    } finally { setRunning(null); }
  }

  return <section className="page-content routes-page">
    <div className="welcome-row"><div><h2>{data?.title || "API endpoints"}</h2><p>Swagger-style API explorer. Requests execute from your browser against the configured NestJS target.</p></div><div className="routes-actions"><span className="count-pill">{loading ? "Loading…" : `${filtered.length} / ${data?.routes.length ?? 0} endpoints`}</span><button className="route-refresh" onClick={() => void load()} disabled={loading} aria-label="Refresh routes"><RefreshCw size={14}/></button></div></div>
    {error ? <div className="connection-error"><FileJson size={18}/><div><strong>Could not load API routes</strong><p>{error}</p><span>Make sure Swagger is enabled and exposes GET /api/docs-json on this NestJS target.</span></div></div> : <>
      <section className="routes-auth-panel">
        <div className="routes-auth-heading"><div><LockKeyhole size={16}/><strong>Global request authentication</strong></div><span>Applied to every Try it out request</span></div>
        <div className="routes-auth-controls">
          <label>Auth type<select value={authMode} onChange={(event) => setAuthMode(event.target.value as AuthMode)}><option value="none">No authentication</option><option value="bearer">Bearer token</option><option value="basic">Basic authentication</option><option value="apiKey">API key header</option><option value="custom">Custom header</option><option value="cookie">Browser cookies</option></select></label>
          {authMode === "bearer" && <label>Bearer token<input type="password" autoComplete="off" value={token} onChange={(event) => setToken(event.target.value)} placeholder="Paste token"/></label>}
          {authMode === "basic" && <><label>Username<input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="off"/></label><label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password"/></label></>}
          {authMode === "apiKey" && <><label>Header name<input value={apiKeyName} onChange={(event) => setApiKeyName(event.target.value)}/></label><label>API key<input type="password" value={token} onChange={(event) => setToken(event.target.value)} autoComplete="off"/></label></>}
          {authMode === "custom" && <><label>Header name<input value={headerName} onChange={(event) => setHeaderName(event.target.value)}/></label><label>Header value<input type="password" value={headerValue} onChange={(event) => setHeaderValue(event.target.value)} autoComplete="off"/></label></>}
          {authMode === "cookie" && <p className="routes-cookie-note">Browser cookies are sent automatically when the API allows credentialed CORS. HttpOnly cookies cannot be entered manually here.</p>}
        </div>
        <p className="routes-auth-note">Credentials stay in this page&apos;s memory and are not saved. Cross-origin APIs must allow this dashboard origin through CORS.</p>
      </section>
      <div className="routes-toolbar"><label className="routes-search"><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search path, handler, summary…"/></label><select value={method} onChange={(event) => setMethod(event.target.value)}><option value="ALL">All methods</option>{["GET","POST","PUT","PATCH","DELETE","OPTIONS","HEAD"].map((item)=><option key={item}>{item}</option>)}</select><select value={tag} onChange={(event) => setTag(event.target.value)}><option value="ALL">All groups</option>{tags.map((item)=><option key={item}>{item}</option>)}</select></div>
      {loading && !data ? <div className="empty-hint">Loading OpenAPI specification…</div> : !filtered.length ? <div className="empty-hint">No endpoints match your filters.</div> : Object.entries(grouped).map(([group, routes])=><div className="route-group" key={group}><div className="route-group-title"><strong>{group}</strong><span>{routes.length} endpoints</span></div>{routes.map((route)=><article className={`route-item ${expanded === route.id ? "expanded" : ""}`} key={route.id}>
        <button className="route-summary" onClick={() => setExpanded(expanded === route.id ? null : route.id)}><span className={methodClass[route.method] || "route-method"}>{route.method}</span><code>{route.path}</code><span className="route-description">{route.summary || route.operationId || "No summary provided"}</span>{route.deprecated && <span className="route-deprecated">Deprecated</span>}{route.auth.length > 0 && <span className="route-auth" title={`Security: ${route.auth.join(", ")}`}><ShieldCheck size={13}/></span>}<ChevronDown size={15} className="route-chevron"/></button>
        {expanded === route.id && <div className="route-details"><p>{route.description || "No description provided."}</p><div className="route-detail-grid"><div><label>Operation ID</label><code>{route.operationId || "—"}</code></div><div><label>Authentication</label><span>{route.auth.join(", ") || "Not specified"}</span></div><div><label>Request body</label><span>{route.requestBody.join(", ") || "None"}</span></div></div>
          {route.parameters.length > 0 && <div className="route-detail-section"><label>Parameters</label><div className="route-parameter-list">{route.parameters.map((param,index)=><div key={`${param.in}-${param.name}-${index}`}><code>{param.name}</code><span>{param.in}</span><small>{param.type}{param.required ? " · required" : ""}</small>{param.description && <p>{param.description}</p>}{["path","query"].includes(param.in) && <input className="route-param-input" aria-label={`${param.in} ${param.name}`} placeholder={param.required ? "Required value" : "Optional value"} value={params[route.id]?.[`${param.in}:${param.name}`] ?? ""} onChange={(event) => updateParam(route.id, `${param.in}:${param.name}`, event.target.value)}/>}</div>)}</div></div>}
          {!["GET","HEAD"].includes(route.method) && <div className="route-detail-section"><label>Request body (JSON or raw text)</label><textarea className="route-body-input" rows={5} spellCheck={false} value={bodies[route.id] ?? ""} onChange={(event) => setBodies((current) => ({ ...current, [route.id]: event.target.value }))} placeholder='{"example": "value"}'/></div>}
          <div className="route-execute-row"><button className="route-execute-button" onClick={() => void execute(route)} disabled={running !== null}><Play size={13}/>{running === route.id ? "Sending…" : "Try it out"}</button>{writeMethods.has(route.method) && <small>Confirmation required before sending this request</small>}</div>
          {results[route.id] && <RouteResult result={results[route.id]} />}
          <div className="route-detail-section"><label>Documented responses</label><div className="route-responses">{route.responses.map((response)=><span key={response.status}><code>{response.status}</code>{response.description}</span>)}</div></div>
        </div>}
      </article>)}</div>)}
      <div className="routes-footnote">OpenAPI {data?.version || "specification"} · {data?.target.name} · Refreshed {data ? new Date(data.fetchedAt).toLocaleTimeString() : "—"} · Base URL {data?.executionBaseUrl}</div>
    </>}
  </section>;
}
