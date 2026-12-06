import Link from "next/link";
import { Topbar } from "@/components/topbar";
import { fetchDevtoolsSnapshot, summarizeGraph } from "@/lib/devtools";

export const dynamic = "force-dynamic";

type ModuleNode = ReturnType<typeof summarizeGraph>["modules"][number];

function groupModules(modules: ModuleNode[]) {
  const groups = new Map<string, ModuleNode[]>();
  for (const moduleItem of modules) {
    const key = moduleItem.label.trim() || moduleItem.kind || "Unknown module";
    const instances = groups.get(key) ?? [];
    instances.push(moduleItem);
    groups.set(key, instances);
  }
  return [...groups.entries()]
    .map(([name, instances]) => ({ name, instances }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export default async function ModulesPage({ searchParams }: { searchParams: Promise<{ target?: string }> }) {
  const { target } = await searchParams;
  let groups: ReturnType<typeof groupModules> = [];
  let totalInstances = 0;
  let error = "";
  try {
    const snapshot = await fetchDevtoolsSnapshot(target);
    const modules = summarizeGraph(snapshot.graph).modules;
    groups = groupModules(modules);
    totalInstances = modules.length;
  } catch (cause) {
    error = cause instanceof Error ? cause.message : "Unable to load modules";
  }

  return <>
    <Topbar title="Module Explorer" />
    <section className="page-content">
      <div className="welcome-row">
        <div>
          <h2>Application modules</h2>
          <p>Modules are grouped by name. Select an instance to inspect its dependencies.</p>
        </div>
        <span className="count-pill">{groups.length} unique modules <span className="module-count-separator">·</span> {totalInstances} instances</span>
      </div>
      {error ? <div className="connection-error"><strong>Snapshot unavailable</strong><p>{error}</p></div> : groups.length === 0 ? (
        <div className="empty-hint">No modules found in the runtime graph.</div>
      ) : (
        <div className="module-grid">
          {groups.map(({ name, instances }) => (
            <article className="module-card module-group-card" key={name}>
              <div className="module-card-head">
                <span className="module-symbol large">M</span>
                <span className="module-instance-count">{instances.length} {instances.length === 1 ? "instance" : "instances"}</span>
              </div>
              <h3>{name}</h3>
              <p>{instances.length === 1 ? "1 runtime graph node" : `${instances.length} runtime graph nodes`}</p>
              <div className="module-instance-list">
                {instances.map((moduleItem, index) => {
                  const source = moduleItem.metadata.filePath ?? moduleItem.metadata.source;
                  const details = [
                    source ? String(source) : null,
                    moduleItem.metadata.dynamic === true ? "Dynamic" : null,
                    moduleItem.metadata.global === true ? "Global" : null,
                  ].filter(Boolean).join(" · ");
                  return (
                    <Link className="module-instance-link" href={`/graph?node=${encodeURIComponent(moduleItem.id)}`} key={moduleItem.id}>
                      <span className="module-instance-copy">
                        <strong>Instance {index + 1}</strong>
                        <small>{details || moduleItem.id}</small>
                      </span>
                      <span className="module-instance-action">View graph →</span>
                    </Link>
                  );
                })}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  </>;
}
