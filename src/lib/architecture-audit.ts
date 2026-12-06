import type { NormalizedGraph, NormalizedNode } from "@/lib/devtools";

export type AuditSeverity = "critical" | "warning" | "info";
export type AuditFinding = {
  id: string;
  severity: AuditSeverity;
  rule: string;
  title: string;
  description: string;
  recommendation: string;
  nodeIds: string[];
  nodeLabels: string[];
};

const isModule = (node: NormalizedNode) => node.kind.includes("module");
const isProvider = (node: NormalizedNode) => node.kind.includes("provider") || node.kind.includes("injectable") || node.kind.includes("service");

function findCycles(nodeIds: string[], adjacency: Map<string, string[]>): string[][] {
  let index = 0;
  const indices = new Map<string, number>();
  const low = new Map<string, number>();
  const stack: string[] = [];
  const onStack = new Set<string>();
  const components: string[][] = [];
  const visit = (id: string) => {
    indices.set(id, index); low.set(id, index); index++;
    stack.push(id); onStack.add(id);
    for (const next of adjacency.get(id) ?? []) {
      if (!indices.has(next)) { visit(next); low.set(id, Math.min(low.get(id)!, low.get(next)!)); }
      else if (onStack.has(next)) low.set(id, Math.min(low.get(id)!, indices.get(next)!));
    }
    if (low.get(id) === indices.get(id)) {
      const component: string[] = [];
      let current: string;
      do { current = stack.pop()!; onStack.delete(current); component.push(current); } while (current !== id);
      if (component.length > 1 || (adjacency.get(id) ?? []).includes(id)) components.push(component);
    }
  };
  for (const id of nodeIds) if (!indices.has(id)) visit(id);
  return components;
}

export function analyzeArchitecture(graph: NormalizedGraph): AuditFinding[] {
  const nodes = graph.nodes;
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const edges = graph.edges.filter((edge) => byId.has(edge.source) && byId.has(edge.target));
  const adjacency = new Map<string, string[]>();
  const degree = new Map<string, number>();
  for (const node of nodes) { adjacency.set(node.id, []); degree.set(node.id, 0); }
  for (const edge of edges) {
    adjacency.get(edge.source)!.push(edge.target);
    degree.set(edge.source, (degree.get(edge.source) ?? 0) + 1);
    degree.set(edge.target, (degree.get(edge.target) ?? 0) + 1);
  }
  const findings: AuditFinding[] = [];
  const add = (finding: AuditFinding) => findings.push(finding);

  for (const cycle of findCycles(nodes.map((node) => node.id), adjacency)) {
    const involved = cycle.map((id) => byId.get(id)!).filter(Boolean);
    const providerCycle = involved.some(isProvider);
    add({
      id: `cycle:${[...cycle].sort().join("|")}`,
      severity: "critical",
      rule: "CIRCULAR_DEPENDENCY",
      title: "Circular dependency detected",
      description: `A dependency cycle connects ${involved.map((node) => node.label).join(" → ")}. Cycles can make initialization order harder to reason about.`,
      recommendation: providerCycle ? "Review constructor injections in this cycle. Extract shared responsibilities or introduce an event/token boundary; use forwardRef only when the cycle is intentional." : "Review the module/provider relationships and remove the circular path where possible.",
      nodeIds: cycle,
      nodeLabels: involved.map((node) => node.label)
    });
  }

  for (const node of nodes.filter(isProvider).filter((item) => (degree.get(item.id) ?? 0) === 0)) {
    add({
      id: `isolated:${node.id}`, severity: "warning", rule: "ISOLATED_PROVIDER",
      title: "Provider has no graph relationships",
      description: `${node.label} is present in the snapshot but has no incoming or outgoing edges. The snapshot alone cannot confirm whether it is unused.`,
      recommendation: "Check whether the provider is registered intentionally and whether it is injected or referenced by another provider, controller, or module.",
      nodeIds: [node.id], nodeLabels: [node.label]
    });
  }

  for (const node of nodes.filter(isModule)) {
    const connections = degree.get(node.id) ?? 0;
    if (connections >= 12) add({
      id: `hub:${node.id}`, severity: "warning", rule: "HIGH_MODULE_COUPLING",
      title: "Module has many graph relationships",
      description: `${node.label} has ${connections} connected relationships in the current snapshot. High connectivity can make changes harder to isolate.`,
      recommendation: "Review the module's responsibilities and consider splitting cohesive capabilities behind smaller module boundaries. Treat this as a review signal, not an automatic design violation.",
      nodeIds: [node.id], nodeLabels: [node.label]
    });
  }

  const severityOrder: Record<AuditSeverity, number> = { critical: 0, warning: 1, info: 2 };
  return findings.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity] || a.title.localeCompare(b.title));
}
