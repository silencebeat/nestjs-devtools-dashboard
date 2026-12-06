import { Topbar } from "@/components/topbar";
import { getDevtoolsTargets } from "@/lib/devtools";

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  let targets: ReturnType<typeof getDevtoolsTargets> = [];
  let error = "";
  try { targets = getDevtoolsTargets(); } catch (cause) { error = cause instanceof Error ? cause.message : "Invalid configuration"; }
  return <><Topbar title="Settings"/><section className="page-content"><div className="welcome-row"><div><h2>Collector configuration</h2><p>Configure one or more NestJS Devtools endpoints on the dashboard server.</p></div><span className="count-pill">{targets.length} configured targets</span></div>
    <article className="settings-card"><div><h3>Configured sources</h3><p>Targets are configured through server environment variables. Secrets are never sent to the browser.</p></div>{error && <p className="config-error">{error}</p>}{targets.map((target)=><div className="target-row" key={target.id}><span className="status-dot connected-dot"/><div><strong>{target.name}</strong><small>{target.url}</small></div><code>{target.id}</code></div>)}{!targets.length && <div className="empty-hint">No target configured yet. Add DEVTOOLS_TARGET_URL to .env.local.</div>}</article>
    <article className="settings-card"><div><h3>Single endpoint</h3><p>For local development, the dashboard server and NestJS app should run on the same machine.</p></div><pre>{`DEVTOOLS_TARGET_NAME=GigFlex Local
DEVTOOLS_TARGET_URL=http://127.0.0.1:8000`}</pre></article>
    <article className="settings-card"><div><h3>Multiple endpoints</h3><p>Use JSON configuration to register local, staging, and public HTTPS targets.</p></div><pre>{`DEVTOOLS_TARGETS=[{"id":"local","name":"Local","url":"http://127.0.0.1:8000"},{"id":"staging","name":"Staging","url":"https://devtools-staging.example.com","apiKey":"YOUR_PROXY_TOKEN"}]`}</pre></article>
    <article className="settings-card"><div><h3>Public endpoint security</h3><p>Expose the introspection snapshot only through HTTPS and protect it with a reverse proxy or private network. The official NestJS integration does not provide API-key authentication itself. If a proxy requires Bearer authentication, set apiKey in the target configuration. Do not expose port 8000 directly to the public internet.</p><p>The collector calls only GET /inspector/graph/snapshot. It never calls POST /inspector/graph/interact.</p></div></article>
  </section></>;
}
