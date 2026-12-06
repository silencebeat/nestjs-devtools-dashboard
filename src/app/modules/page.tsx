import { Topbar } from "@/components/topbar";
import { fetchDevtoolsSnapshot, summarizeGraph } from "@/lib/devtools";

export const dynamic = "force-dynamic";

export default async function ModulesPage({ searchParams }: { searchParams: Promise<{ target?: string }> }) {
  const { target } = await searchParams;
  let modules: ReturnType<typeof summarizeGraph>["modules"] = [];
  let error = "";
  try { const snapshot = await fetchDevtoolsSnapshot(target); modules = summarizeGraph(snapshot.graph).modules; }
  catch (cause) { error = cause instanceof Error ? cause.message : "Unable to load modules"; }
  return <><Topbar title="Module Explorer"/><section className="page-content"><div className="welcome-row"><div><h2>Application modules</h2><p>Module nodes discovered in the NestJS serialized graph.</p></div><span className="count-pill">{modules.length} modules</span></div>{error ? <div className="connection-error"><strong>Snapshot unavailable</strong><p>{error}</p></div> : <div className="module-grid">{modules.map((module)=> <article className="module-card" key={module.id}><div className="module-card-head"><span className="module-symbol large">M</span><span className="health healthy"><i/>Live</span></div><h3>{module.label}</h3><p>{String(module.metadata.filePath ?? module.metadata.source ?? "Module from runtime graph")}</p><div className="module-card-stats"><span><strong>{String(module.metadata.global ?? "—")}</strong> global</span><span><strong>{String(module.metadata.dynamic ?? "—")}</strong> dynamic</span><span><strong>{String(module.metadata.type ?? "module")}</strong> type</span></div></article>)}</div>}</section></>;
}
