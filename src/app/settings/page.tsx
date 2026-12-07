import { Topbar } from "@/components/topbar";
import { getDevtoolsTargets } from "@/lib/devtools";

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  let targets: ReturnType<typeof getDevtoolsTargets> = [];
  let error = "";
  try { targets = getDevtoolsTargets(); } catch (cause) { error = cause instanceof Error ? cause.message : "Invalid configuration"; }
  return <><Topbar title="Settings"/><section className="page-content"><div className="welcome-row"><div><h2>Collector configuration</h2><p>Configure NestJS Devtools targets and NestLens SDK endpoints on the dashboard server.</p></div><span className="count-pill">{targets.length} configured targets</span></div>
    <article className="settings-card"><div><h3>Configured sources</h3><p>Targets are configured through server environment variables. Secrets are never sent to the browser.</p></div>{error && <p className="config-error">{error}</p>}{targets.map((target)=><div className="target-row" key={target.id}><span className="status-dot connected-dot"/><div><strong>{target.name}</strong><small>{target.url}</small></div><code>{target.id}</code></div>)}{!targets.length && <div className="empty-hint">No target configured yet. Add DEVTOOLS_TARGET_URL to .env.local.</div>}</article>
    <article className="settings-card"><div><h3>Single endpoint</h3><p>For local development, the dashboard server and NestJS app should run on the same machine.</p></div><pre>{`DEVTOOLS_TARGET_NAME=GigFlex Local
DEVTOOLS_TARGET_URL=http://127.0.0.1:8000`}</pre></article>
    <article className="settings-card"><div><h3>Multiple endpoints</h3><p>Use JSON configuration to register local, staging, and public HTTPS targets.</p></div><pre>{`DEVTOOLS_TARGETS=[{"id":"gigflex-prod","name":"GigFlex Production","url":"https://api.example.com","apiBaseUrl":"https://api.example.com","healthCheckPath":"/v1/health","openApiUrl":"https://api.example.com/nestlens/openapi","openApiToken":"YOUR_NESTLENS_SWAGGER_TOKEN","snapshotUrl":"https://api.example.com/nestlens/devtools/snapshot","snapshotToken":"YOUR_NESTLENS_DEVTOOLS_TOKEN"}]`}</pre></article>
    <article className="settings-card"><div><h3>NestLens SDK endpoints</h3><p>For SDK-integrated applications, configure <code>openApiUrl</code> as the application URL ending in <code>/nestlens/openapi</code> and set <code>openApiToken</code> to the same dedicated <code>NESTLENS_SWAGGER_TOKEN</code> used by the NestJS app. The Dashboard sends it server-side as a Bearer token; it is never exposed to the browser.</p><p>For architecture snapshots, configure <code>snapshotUrl</code> as <code>/nestlens/devtools/snapshot</code> and <code>snapshotToken</code> as the matching <code>NESTLENS_DEVTOOLS_TOKEN</code>. Keep the underlying NestJS Devtools listener private.</p><p>The collector calls only GET /inspector/graph/snapshot. It never calls POST /inspector/graph/interact.</p></div></article>
  </section></>;
}
