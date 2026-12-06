import { GitBranch } from "lucide-react";
import { Topbar } from "@/components/topbar";
import { fetchDevtoolsSnapshot, summarizeGraph } from "@/lib/devtools";

export const dynamic = "force-dynamic";

export default async function ProvidersPage({ searchParams }: { searchParams: Promise<{ target?: string }> }) {
  const { target } = await searchParams;
  let providers: ReturnType<typeof summarizeGraph>["providers"] = [];
  let error = "";
  try { const snapshot = await fetchDevtoolsSnapshot(target); providers = summarizeGraph(snapshot.graph).providers; }
  catch (cause) { error = cause instanceof Error ? cause.message : "Unable to load providers"; }
  return <><Topbar title="Providers"/><section className="page-content"><div className="welcome-row"><div><h2>Provider registry</h2><p>Provider and injectable nodes discovered in the runtime graph.</p></div><span className="count-pill">{providers.length} providers</span></div>{error ? <div className="connection-error"><strong>Snapshot unavailable</strong><p>{error}</p></div> : <div className="module-table"><div className="provider-table-header"><span>PROVIDER</span><span>TYPE</span><span>SCOPE</span><span>NODE ID</span></div>{providers.map((provider)=><div className="provider-row" key={provider.id}><span className="module-name"><span className="provider-symbol"><GitBranch size={14}/></span><strong>{provider.label}</strong></span><span>{provider.kind}</span><span>{String(provider.metadata.scope ?? "—")}</span><span title={provider.id}>{provider.id.slice(0,12)}</span></div>)}{!providers.length && <div className="empty-hint">No provider nodes were identified. Check the snapshot metadata type mapping.</div>}</div>}</section></>;
}
